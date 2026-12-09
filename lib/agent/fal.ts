import {
  AgentRequestError,
  createFalClient,
  isAgentStopped,
  type AgentClient,
  type AgentMessage,
  type AgentRequest,
  type AgentResponseView,
} from "@fal-ai/client";
import { businessSkillEnabled, defaultImageModel, falKey } from "./env";
import { businessSkill } from "./business-skill.mjs";
import { activityFrom } from "./activity";
import { imageRouting } from "./image-routing";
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

function editScope(conversationId: string, falConversationId: string) {
  return JSON.stringify(["edit-image", conversationId, falConversationId]);
}

function mediaFrom(
  response: AgentResponseView,
  conversationId: string,
): Snapshot["media"] {
  const artifacts = response.final_artifacts.length
    ? response.final_artifacts
    : response.artifacts;
  return artifacts.flatMap(({ id, media_type: type, files }) => {
    if (type !== "image" && type !== "video") return [];
    const file = files?.find(
      (file) =>
        file.mime_type.startsWith(type + "/") &&
        file.url.startsWith("https://"),
    );
    return file
      ? [
          {
            type,
            url: file.url,
            downloadUrl: falDownloadUrl(file.url),
            editToken:
              type === "image"
                ? seal(
                    id,
                    editScope(conversationId, response.fal.conversation_id),
                  )
                : undefined,
          },
        ]
      : [];
  });
}

const titleLine = /^Result title:[ \t]*(.+)$/gim;
const draftLine = /^Result draft:[ \t]*(.+)$/gim;
const sentences = new Intl.Segmenter(undefined, { granularity: "sentence" });

function messageText(message: AgentMessage) {
  return message.content
    .filter((part) => part.type === "output_text")
    .map((part) => part.text)
    .join("\n");
}

function completionText(response: AgentResponseView, media: Snapshot["media"]) {
  // A "completed" assistant message can be part of an earlier planning turn.
  // Only use captions that the response lists after the delivered media.
  const lastArtifact = response.output.findLastIndex(
    (item) =>
      item.type === "fal.artifact" &&
      item.files?.some((file) => media.some(({ url }) => url === file.url)),
  );
  const message = (media.length && lastArtifact === -1
    ? []
    : response.output.slice(lastArtifact + 1))
    .findLast((item) => item.type === "message" && item.status === "completed");
  const text =
    message?.type === "message"
      ? messageText(message).replace(titleLine, "").replace(draftLine, "").trim()
      : "";

  if (!media.length) return text;
  const describesPendingWork =
    /\b(?:waiting for (?:your|you to)|(?:awaiting|pending|needs?) (?:your )?approval|before (?:i|we) (?:create|generate|start)|(?:once|after) you (?:approve|confirm)|i(?:['’]m| am) (?:making|creating|generating)|i(?:['’]ll| will) (?:make|create|generate))\b/i.test(
      text,
    );
  const isGenericStatus =
    /^(?:your (?:image|video|results?) (?:is|are) ready|done|here[’']s a first draft based on your request)[.!]?$/i.test(
      text,
    );
  const caption = text && !describesPendingWork && !isGenericStatus ? text : "";

  // Some runs end at the media tool. Use the prepared handoff only after
  // a result has successfully arrived, and keep progress text out of it.
  const messages = response.output.flatMap((item) =>
    item.type === "message" && item.status === "completed"
      ? [messageText(item)]
      : [],
  );
  const draft = messages
    .flatMap((message) => [...message.matchAll(draftLine)])
    .at(-1)?.[1]
    .trim();
  const title = messages
    .flatMap((message) => [...message.matchAll(titleLine)])
    .at(-1)?.[1]
    .trim()
    .replace(/[.!]+$/, "");
  const hasImage = media.some(({ type }) => type === "image");
  const description =
    caption ||
    draft ||
    (title && title.length <= 100 ? `Here’s your ${title}.` : "");
  const introduction =
    description ||
    (hasImage ? "I’ve created the image for you." : "Your video is ready.");
  const nextStep = hasImage
    ? "If you’d like to change a detail, choose Edit image and tell me what to adjust."
    : "You can play it here or download a copy.";
  const parts = [...sentences.segment(introduction)];
  if (parts.length >= 2) {
    return parts.slice(0, 3).map(({ segment }) => segment).join("").trim();
  }
  return `${introduction}${/[.!?]$/.test(introduction) ? "" : "."} ${nextStep}`;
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
    const sourceId =
      input.editSource && conversation
        ? open(input.editSource, editScope(input.conversationId, conversation))
        : null;
    if (input.editSource && !sourceId) {
      yield { ...base, status: "failed", error: "image_reference" };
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
      const poster = input.poster;
      const routing = imageRouting(
        defaultImageModel(),
        !poster && input.mode !== "video",
      );
      const replyInstructions = [
        instruction,
        ...(input.mode !== "video" && !sourceId ? [routing.instruction] : []),
        "When asked to modify an existing image, use the specified image as an input to fal-ai/nano-banana/edit. If an image artifact is attached, edit that exact image. Preserve everything the user did not ask to change. Return one edited image and leave the original intact.",
        "Work from the user's words, choose sensible creative defaults, and use earlier creations when the user refers to them.",
        "Before generating, identify the user's goal. A request like 'Make an image for my bakery' describes a business but leaves the use and subject open. Ask what the image is for before choosing a scene.",
        "When an answer would materially change the result, use a structured clarification with up to three short questions and a few choices tailored to the request. Reuse business names and exact wording already supplied.",
        "A poster can be a simple brand introduction, a sign, or an announcement. Treat a named shop asking for a beautiful poster as a brand poster unless the user indicates a promotion. Ask about discounts, prices, or offers only if the user requests a promotion and the detail is needed. For a shop-name poster, use the supplied name and ask about where it will be shown only if that changes the layout.",
        "Wait for any clarification answers before generating. Once the goal is clear, use sensible defaults and generate one result.",
        "When the brief is clear and immediately before calling the media tool, include a single line starting with 'Result draft:' followed by two short sentences ready to show if the tool returns successfully. Name the deliverable in the user's language and mention one choice from the brief or a relevant refinement. Avoid claiming that specific visual details or exact lettering are correct before you can verify them.",
        "After the media comes back, write a fresh user-facing reply in two or three short sentences without a label. Lead with what you made for this request. Describe a choice that serves the user's goal, or for an edit, say what changed. If useful, suggest one concrete refinement tied to the result. Ground the reply in the brief and what the result confirms. Avoid generic status copy, approval updates, and claims about details you cannot verify.",
        "If a media tool fails, stop and reply exactly 'Generation failed.' Forma will show the recovery message.",
        "Keep model names and technical settings out of the reply unless the user asks about them. Never start another generation without a request.",
      ].join(" ");
      const request = poster
        ? `Create one photo for the artwork panel of a ${posterFormats[poster.format].ratio} poster. Focus on the subject that fits the request. Forma adds any poster text separately, so keep the photo free of lettering, logos, and graphic layouts.\nPoster idea: ${input.prompt}\nPoster text for visual context: ${[poster.business, poster.headline].filter(Boolean).join(" / ")}`
        : input.prompt;
      const instructions = `${replyInstructions}\n\nUser request:\n${request}`;
      const agentInput: AgentRequest["input"] = sourceId
        ? [
            {
              role: "user",
              content: [
                { type: "input_text", text: instructions },
                {
                  type: "fal.input_artifact",
                  artifact_id: sourceId,
                  revision: 1,
                },
              ],
            },
          ]
        : instructions;
      const snapshots = input.submission
        ? resume(agent, input.submission, inputScope(input), options)
        : agent.stream(
            {
              ...(conversation ? { conversation } : {}),
              fal: {
                ...(!poster && { on_ambiguity: "ask" }),
                ...(businessSkillEnabled() && { skills: [businessSkill.name] }),
                generation_settings_overrides:
                  input.mode === "video" || sourceId
                    ? { reviewBeforeGenerating: false }
                    : routing.settings,
              },
              input: agentInput,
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
        const media = mediaFrom(response, input.conversationId);
        const text =
          status === "completed" ? completionText(response, media) : "";
        if (status === "completed" && !media.length) {
          // A completed agent turn can still contain a failed generation tool call.
          const failedOperation = response.output.some(
            (item) => item.type === "fal.operation" && item.status === "failed",
          );
          const failedTool = response.fal.activities?.some((step) => {
            if (step.kind !== "tool") return false;
            const { output } = step;
            return (
              output &&
              typeof output === "object" &&
              (("error" in output && Boolean(output.error)) ||
                ("isError" in output && output.isError === true))
            );
          });
          if (
            response.error ||
            failedOperation ||
            failedTool ||
            !text ||
            /^generation failed[.!]?$/i.test(text) ||
            /\brequest was rejected before it ran\b/i.test(text)
          ) {
            yield { ...snapshot, status: "failed", error: "generation" };
            return;
          }
        }
        yield {
          ...snapshot,
          status,
          text:
            status === "completed"
              ? text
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
