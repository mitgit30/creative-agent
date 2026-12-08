import {
  AgentRequestError,
  createFalClient,
  isAgentStopped,
  type AgentClient,
  type AgentResponseView,
} from "@fal-ai/client";
import { businessSkillEnabled, defaultImageModel, falKey } from "./env";
import { businessSkill } from "./business-skill.mjs";
import { activityFrom } from "./activity";
import { falDownloadUrl } from "./download";
import { open, seal } from "./tokens";
import { posterFormats } from "../poster";
import {
  initialSnapshot,
  type AgentInput,
  type AgentProvider,
  type ErrorCode,
  type Snapshot,
} from "./types";

function mediaFrom(response: AgentResponseView): Snapshot["media"] {
  const artifacts = response.final_artifacts.length
    ? response.final_artifacts
    : response.artifacts;
  return artifacts.flatMap(({ media_type: type, files }) => {
    if (type !== "image" && type !== "video") return [];
    const file = files?.find(
      (file) =>
        file.mime_type.startsWith(type + "/") &&
        file.url.startsWith("https://"),
    );
    return file
      ? [{ type, url: file.url, downloadUrl: falDownloadUrl(file.url) }]
      : [];
  });
}

function completionText(response: AgentResponseView, media: Snapshot["media"]) {
  // A "completed" assistant message can be part of an earlier planning turn.
  // Only use captions that the response lists after the delivered media.
  const lastArtifact = response.output.findLastIndex(
    (item) =>
      item.type === "fal.artifact" &&
      item.files?.some((file) => media.some(({ url }) => url === file.url)),
  );
  const message = response.output
    .slice(lastArtifact + 1)
    .findLast((item) => item.type === "message" && item.status === "completed");
  const text =
    message?.type === "message"
      ? message.content
          .filter((part) => part.type === "output_text")
          .map((part) => part.text)
          .join("")
          .trim()
      : "";

  if (!media.length) return text;
  const describesPendingWork =
    /\b(?:waiting for (?:your|you to)|(?:awaiting|pending|needs?) (?:your )?approval|before (?:i|we) (?:create|generate|start)|(?:once|after) you (?:approve|confirm)|i(?:['’]m| am) (?:making|creating|generating)|i(?:['’]ll| will) (?:make|create|generate))\b/i.test(
      text,
    );
  if (text && !describesPendingWork) return text;
  if (media.length > 1) return "Your results are ready.";
  return media[0].type === "image"
    ? "Your image is ready."
    : "Your video is ready.";
}

// Bind answers to the app's original turn, separately from conversation tokens.
function inputScope(input: AgentInput) {
  return JSON.stringify(["input", input.conversationId, input.responseId]);
}

async function* resume(
  agent: AgentClient,
  submission: NonNullable<AgentInput["submission"]>,
  scope: string,
  options: {
    signal: AbortSignal;
    idempotencyKey: string;
  },
) {
  const ids = open(submission.token, scope);
  if (!ids) {
    throw new Error("Invalid Agent input token");
  }
  const [responseId, requestId] = JSON.parse(ids) as [string, string];
  const snapshot = await agent.responses.answer(
    responseId,
    {
      input_request_id: requestId,
      answer: submission.answer,
    },
    options,
  );
  yield snapshot;
  if (!isAgentStopped(snapshot)) {
    yield* agent.responses.stream(responseId, { signal: options.signal });
  }
}

export const falProvider: AgentProvider = {
  async *stream(input, signal) {
    const base = initialSnapshot(input);
    yield base;

    const conversation =
      input.continuation && open(input.continuation, input.conversationId);
    if (input.continuation && !conversation) {
      yield { ...base, status: "failed", error: "bad_prompt" };
      return;
    }

    const deadline = AbortSignal.timeout(480_000);
    const agent = createFalClient({ credentials: falKey() }).agent;
    const options = {
      signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
      idempotencyKey: input.attemptId ?? input.responseId,
    };

    try {
      const instruction =
        input.mode === "auto"
          ? "Choose image or video based on the request and prior context."
          : `Use ${input.mode} as the output format for this request.`;
      const replyInstructions = [
        instruction,
        "Work from the user's words, choose sensible creative defaults, and use earlier creations when the user refers to them.",
        "Before generating, identify the user's goal. A request like 'Make an image for my bakery' describes a business but leaves the use and subject open. Ask what the image is for before choosing a scene.",
        "When an answer would materially change the result, use a structured clarification with up to three short questions and a few choices tailored to the request. Reuse business names and exact wording already supplied.",
        "A poster can be a simple brand introduction, a sign, or an announcement. Treat a named shop asking for a beautiful poster as a brand poster unless the user indicates a promotion. Ask about discounts, prices, or offers only if the user requests a promotion and the detail is needed. For a shop-name poster, use the supplied name and ask about where it will be shown only if that changes the layout.",
        "Wait for any clarification answers before generating. Once the goal is clear, use sensible defaults and generate one result.",
        "After the media has been returned, write a new final message with one natural sentence about what you made. Use the user's language and mention a distinctive detail supported by the result. For an edit, describe what changed.",
        "Keep model names and technical settings out of the reply unless the user asks about them. Offer another generation only when requested.",
      ].join(" ");
      const poster = input.poster;
      const request = poster
        ? `Create one photo for the artwork panel of a ${posterFormats[poster.format].ratio} poster. Focus on the subject that fits the request. Forma adds any poster text separately, so keep the photo free of lettering, logos, and graphic layouts.\nPoster idea: ${input.prompt}\nPoster text for visual context: ${[poster.business, poster.headline].filter(Boolean).join(" / ")}`
        : input.prompt;
      const snapshots = input.submission
        ? resume(agent, input.submission, inputScope(input), options)
        : agent.stream(
            {
              ...(conversation ? { conversation } : {}),
              fal: {
                ...(!poster && { on_ambiguity: "ask" }),
                ...(businessSkillEnabled() && { skills: [businessSkill.name] }),
                generation_settings_overrides: {
                  preferredModels: { "text-to-image": defaultImageModel() },
                  reviewBeforeGenerating: false,
                },
              },
              input: `${replyInstructions}\n\nUser request:\n${request}`,
            },
            options,
          );

      for await (const response of snapshots) {
        const snapshot = {
          ...base,
          continuation: seal(
            response.fal.conversation_id,
            input.conversationId,
          ),
          activity: activityFrom(response),
          businessSkillActive:
            response.fal.activated_skills?.includes(businessSkill.name) ??
            false,
        };
        if (response.fal.pending_submission) {
          yield {
            ...snapshot,
            status: "failed",
            error: "network",
          };
          return;
        }
        const pending = response.pending_inputs[0];
        if (pending) {
          const token = seal(
            JSON.stringify([response.id, pending.id]),
            inputScope(input),
          );
          yield {
            ...snapshot,
            status: "waiting",
            clarification:
              pending.kind === "clarification"
                ? {
                    token,
                    prompt: pending.prompt,
                    kind: "clarification",
                    questions: pending.questions,
                  }
                : {
                    token,
                    prompt: pending.prompt,
                    kind: "approval",
                    choices: pending.accepted_answers,
                  },
          };
          return;
        }
        if (
          input.submission?.answer.kind === "approval" &&
          input.submission.answer.decision === "reject"
        ) {
          yield {
            ...snapshot,
            status: "completed",
            text: "Generation cancelled.",
          };
          return;
        }
        if (
          response.status === "failed" ||
          response.status === "incomplete" ||
          response.status === "cancelled"
        ) {
          yield {
            ...snapshot,
            status: "failed",
            error: "generation",
          };
          return;
        }

        const status =
          response.status === "in_progress" ? "running" : response.status;
        const media = mediaFrom(response);
        yield {
          ...snapshot,
          status,
          text:
            status === "completed"
              ? completionText(response, media)
              : status === "running"
                ? "This can take a moment."
                : base.text,
          media,
        };
      }
    } catch (error) {
      if (signal?.aborted) return;
      let code: ErrorCode = "generation";
      if (deadline.aborted) code = "timeout";
      else if (error instanceof AgentRequestError) {
        if (!error.status || error.status >= 500) code = "network";
        else if (error.status === 401 || error.status === 403)
          code = "provider_access";
        else if (error.status === 429) code = "rate_limit";
        else if (error.status === 400 || error.status === 422)
          code = "bad_prompt";
      }
      yield { ...base, status: "failed", error: code };
    }
  },
};
