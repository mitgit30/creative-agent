import { createHmac, timingSafeEqual } from "node:crypto";
import {
  AgentRequestError,
  createFalClient,
  isAgentStopped,
  type AgentClient,
  type AgentResponseView,
} from "@fal-ai/client";
import { defaultImageModel, falKey } from "./env";
import { posterFormats } from "../poster";
import {
  initialSnapshot,
  type AgentInput,
  type AgentProvider,
  type ErrorCode,
  type Snapshot,
} from "./types";

function sign(value: string, chatId: string) {
  return createHmac("sha256", falKey())
    .update(JSON.stringify([chatId, value]))
    .digest("base64url");
}

function seal(value: string, chatId: string) {
  return Buffer.from(value).toString("base64url") + "." + sign(value, chatId);
}

function open(token: string, chatId: string) {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const value = Buffer.from(encoded, "base64url").toString("utf8");
  const received = Buffer.from(signature);
  const expected = Buffer.from(sign(value, chatId));
  return received.length === expected.length &&
    timingSafeEqual(received, expected)
    ? value
    : null;
}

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
    return file ? [{ type, url: file.url }] : [];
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
        "When an answer would materially change the result, use a structured clarification with one to three short questions and a few plain-language choices tailored to the request. Do not repeat details the user supplied. For a vague business image, ask about the use first, such as a promo, product photo, or storefront banner. Ask for exact names or offers only when the artwork will display them.",
        "Wait for the answer before generating media. For a concrete request, use sensible defaults and generate one result once confirmed.",
        "After the media has been returned, write a new final message with one natural sentence about what you made. Use the user's language and mention a distinctive detail supported by the result. For an edit, describe what changed.",
        "Keep model names and technical settings out of the reply unless the user asks about them. Offer another generation only when requested.",
      ].join(" ");
      const poster = input.poster;
      const request = poster
        ? `Create one photo for the artwork panel of a ${posterFormats[poster.format].ratio} poster. Focus on the scene or subject that fits the request. The app adds the headline and business name separately, so leave all lettering, logos, and graphic layouts out of the photo.\nPoster idea: ${input.prompt}\nOffer or headline for visual context: ${poster.headline}`
        : input.prompt;
      const snapshots = input.submission
        ? resume(agent, input.submission, inputScope(input), options)
        : agent.stream(
            {
              ...(conversation ? { conversation } : {}),
              fal: {
                ...(!poster && { on_ambiguity: "ask" }),
                generation_settings_overrides: {
                  preferredModels: { "text-to-image": defaultImageModel() },
                  reviewBeforeGenerating: !poster,
                },
              },
              input: `${replyInstructions}\n\nUser request:\n${request}`,
            },
            options,
          );

      for await (const response of snapshots) {
        const continuation = seal(
          response.fal.conversation_id,
          input.conversationId,
        );
        if (response.fal.pending_submission) {
          yield {
            ...base,
            continuation,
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
            ...base,
            continuation,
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
            ...base,
            continuation,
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
            ...base,
            continuation,
            status: "failed",
            error: "generation",
          };
          return;
        }

        const status =
          response.status === "in_progress" ? "running" : response.status;
        const media = mediaFrom(response);
        yield {
          ...base,
          continuation,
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
