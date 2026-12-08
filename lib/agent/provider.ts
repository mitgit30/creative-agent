import { initialSnapshot, type AgentProvider } from "./types";
import { providerName } from "./env";
import { falProvider } from "./fal";

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const mockProvider: AgentProvider = {
  async *stream(input) {
    const base = initialSnapshot(input);
    yield base;
    for (const text of [
      "Preparing your prompt…",
      "Composing the scene…",
      "Finishing the details…",
    ]) {
      await wait(650);
      yield { ...base, text, status: "running" };
    }
    const prompt = input.prompt.toLowerCase();
    const error = prompt.includes("[timeout]")
      ? "timeout"
      : prompt.includes("[fail]")
        ? "generation"
        : prompt.includes("[bad-prompt]")
          ? "bad_prompt"
          : null;
    if (error) {
      yield { ...base, status: "failed", text: "", error };
      return;
    }
    const type = input.mode === "video" ? "video" : "image";
    const url =
      type === "video"
        ? "/studies/dune-drift.webm"
        : /arch|pink|passage/.test(prompt)
          ? "/studies/rose-arcade.jpg"
          : "/studies/chrome-knot.jpg";
    yield {
      ...base,
      status: "completed",
      text: `Here’s your sample ${type}.`,
      media: [{ type, url }],
    };
  },
};

export function getProvider(): AgentProvider {
  const providers = { mock: mockProvider, fal: falProvider };
  return providers[providerName()];
}
