export type MediaType = "image" | "video";
export type OutputMode = MediaType | "auto";
export type ErrorCode =
  | "bad_prompt"
  | "timeout"
  | "network"
  | "generation"
  | "provider_access"
  | "rate_limit"
  | "input_required";
export type AgentInput = {
  prompt: string;
  mode: OutputMode;
  conversationId: string;
  responseId: string;
  attemptId?: string;
  continuation?: string;
  poster?: PosterBrief;
};
export type Snapshot = {
  conversationId: string;
  responseId: string;
  text: string;
  status: "queued" | "running" | "completed" | "failed";
  media: { type: MediaType; url: string }[];
  error: ErrorCode | null;
  continuation?: string;
};
export interface AgentProvider {
  stream(input: AgentInput, signal?: AbortSignal): AsyncIterable<Snapshot>;
}
export function initialSnapshot(input: AgentInput): Snapshot {
  return {
    conversationId: input.conversationId,
    responseId: input.responseId,
    text: "Waiting to start…",
    status: "queued",
    media: [],
    error: null,
  };
}
import type { PosterBrief } from "../poster";
