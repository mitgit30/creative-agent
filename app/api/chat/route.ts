import { getProvider } from "@/lib/agent/provider";
import { initialSnapshot, type AgentInput } from "@/lib/agent/types";
import { isPosterBrief } from "@/lib/poster";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (
    !body ||
    typeof body.prompt !== "string" ||
    !body.prompt.trim() ||
    body.prompt.length > 2000 ||
    !["auto", "image", "video"].includes(body.mode) ||
    typeof body.conversationId !== "string" ||
    !body.conversationId ||
    typeof body.responseId !== "string" ||
    !body.responseId ||
    (body.poster !== undefined &&
      (body.mode !== "image" || !isPosterBrief(body.poster))) ||
    (body.attemptId !== undefined &&
      (typeof body.attemptId !== "string" || body.attemptId.length > 100)) ||
    (body.continuation !== undefined &&
      (typeof body.continuation !== "string" ||
        body.continuation.length > 1000))
  ) {
    return Response.json({ error: "bad_prompt" }, { status: 400 });
  }
  const input: AgentInput = { ...body, prompt: body.prompt.trim() };
  const disconnect = new AbortController();
  const signal = AbortSignal.any([request.signal, disconnect.signal]);
  const iterator = getProvider().stream(input, signal)[Symbol.asyncIterator]();
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await iterator.next();
        if (signal.aborted) return;
        if (done) controller.close();
        else
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(value)}\n\n`),
          );
      } catch {
        if (signal.aborted) return;
        const failure = {
          ...initialSnapshot(input),
          status: "failed",
          text: "",
          error: "generation",
        };
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(failure)}\n\n`),
        );
        controller.close();
      }
    },
    async cancel() {
      disconnect.abort();
      await iterator.return?.();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
