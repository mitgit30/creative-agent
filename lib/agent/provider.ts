import { initialSnapshot, type AgentProvider } from "./types";
import { providerName } from "./env";
import { falProvider } from "./fal";
import { starterExamples } from "../examples";

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const sampleImages = [
  "/studies/chrome-knot.jpg",
  "/studies/rose-arcade.jpg",
  ...starterExamples.map((example) => example.cover),
];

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
    const sample = starterExamples.find(
      (example) => example.prompt.toLowerCase() === prompt,
    );
    const sourceImage = sampleImages.find(
      (image) => image === input.editSource,
    );
    const url =
      type === "video"
        ? "/studies/dune-drift.webm"
        : (sourceImage ??
          sample?.cover ??
          (/arch|pink|passage/.test(prompt)
            ? "/studies/rose-arcade.jpg"
            : "/studies/chrome-knot.jpg"));
    yield {
      ...base,
      status: "completed",
      text: input.editSource
        ? "This is a mock edit. In live mode, Forma applies your changes to the selected image."
        : sample && type === "image"
          ? `Here’s a sample for “${sample.title}.” You can open it for a closer look or download a copy.`
          : `Here’s a sample ${type} from the demo. In live mode, Forma creates a result based on your request.`,
      media: [{ type, url, editToken: type === "image" ? url : undefined }],
    };
  },
};

export function getProvider(): AgentProvider {
  const providers = { mock: mockProvider, fal: falProvider };
  return providers[providerName()];
}
