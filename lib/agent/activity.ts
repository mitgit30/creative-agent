import type { AgentResponseView } from "@fal-ai/client";
import type { ActivityStep } from "./types";

function activityLabel(name: string) {
  const text = name.toLowerCase().replaceAll(/[_-]/g, " ");
  if (/\b(search|discover|inspect)\b/.test(text))
    return "Checking generation options";
  if (/\b(video|motion)\b/.test(text)) return "Creating your video";
  if (/\b(edit|editing|retouch)\b/.test(text)) return "Editing your image";
  if (/\b(image|images|photo)\b/.test(text)) return "Creating your image";
  if (/\b(generate|generation|inference)\b/.test(text))
    return "Generating your result";
  return "Working on your request";
}

export function activityFrom(response: AgentResponseView): ActivityStep[] {
  const tools = (response.fal.activities ?? []).filter(
    (step) => step.kind === "tool",
  );
  const steps = new Map<string, ActivityStep>();
  for (const tool of tools) {
    const label = activityLabel([tool.name, tool.node, tool.label].join(" "));
    steps.set(label, { label, status: tool.status });
  }
  // Operations also cover runtimes without tool activity and can outlast a tool call.
  for (const item of response.output) {
    if (item.type !== "fal.operation") continue;
    const label = activityLabel(item.name + " " + item.kind);
    const status = item.status === "in_progress" ? "running" : item.status;
    steps.set(label, { label, status });
  }
  return Array.from(steps.values()).slice(-5);
}
