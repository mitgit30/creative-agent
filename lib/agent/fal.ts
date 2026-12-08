import { createHmac, timingSafeEqual } from "node:crypto";
import {
  AgentRequestError,
  createFalClient,
  type AgentResponseView,
} from "@fal-ai/client";
import { defaultImageModel, falKey } from "./env";
import { posterFormats } from "../poster";
import {
  initialSnapshot,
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
        "Ask one short question only if a missing detail would materially change the result.",
        "Once the result is ready, write one natural sentence about what you made. Use the user's language and mention a distinctive detail supported by the result. For an edit, describe what changed.",
        "Keep model names and technical settings out of the reply unless the user asks about them. Offer another generation only when requested.",
      ].join(" ");
      const poster = input.poster;
      const request = poster
        ? `Create one photo for the artwork panel of a ${posterFormats[poster.format].ratio} poster. Focus on the scene or subject that fits the request. The app adds the headline and business name separately, so leave all lettering, logos, and graphic layouts out of the photo.\nPoster idea: ${input.prompt}\nOffer or headline for visual context: ${poster.headline}`
        : input.prompt;
      const snapshots = agent.stream(
        {
          ...(conversation ? { conversation } : {}),
          fal: {
            generation_settings_overrides: {
              preferredModels: { "text-to-image": defaultImageModel() },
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
        if (
          response.fal.phase === "waiting_for_input" ||
          response.fal.pending_submission
        ) {
          yield {
            ...base,
            text: response.pending_inputs[0]?.prompt ?? "",
            status: "failed",
            error: "input_required",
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
        // The SDK's output_text also includes earlier assistant messages.
        const lastMessage = response.output.findLast(
          (item) => item.type === "message" && item.status === "completed",
        );
        const caption =
          lastMessage?.type === "message"
            ? lastMessage.content
                .filter((part) => part.type === "output_text")
                .map((part) => part.text)
                .join("")
                .trim()
            : "";
        yield {
          ...base,
          continuation,
          status,
          text:
            status === "completed"
              ? caption || (media.length > 0 ? "Your result is ready." : "")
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
