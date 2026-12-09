import type { AgentGenerationSettingsOverrides } from "@fal-ai/client";

const textImageModel = "openai/gpt-image-2";
const detailedImageModel = "fal-ai/nano-banana-2";

export function imageRouting(defaultModel: string, automatic: boolean) {
  const instructions = automatic
    ? [
        "For text-to-image, choose the endpoint after any clarification, using the full brief and the user's answers.",
        `Default to ${defaultModel} for ordinary photos, backgrounds, quick drafts, and requests whose details the default can satisfy.`,
        `Use ${textImageModel} with quality low only when exact lettering must be part of the generated pixels or several precise placement requirements are essential to a usable image.`,
        `Use ${detailedImageModel} at 1K when the user needs a carefully composed product image with several distinct elements or explicitly prioritizes a polished result and the brief warrants it. Keep web search off and use minimal thinking.`,
        "Reason from the requested deliverable, not prompt length, the word poster, or generic words such as beautiful. If two routes meet the need, choose the cheaper one.",
      ]
    : [
        `For text-to-image, use ${defaultModel}. Editable poster words are added by Forma and do not require a typography model.`,
      ];

  const settings: AgentGenerationSettingsOverrides = {
    // A saved preferred endpoint can pin the whole chat. Leave selection to
    // the agent for routed turns and pin the configured model for poster art.
    preferredModels: { "text-to-image": automatic ? null : defaultModel },
    groups: {
      "text-to-image": {
        model: automatic ? null : defaultModel,
        // The override is scoped to GPT Image 2's schema.
        ...(automatic || defaultModel === textImageModel
          ? {
              fields: {
                quality: {
                  value: "low",
                  sourceEndpointId: textImageModel,
                  label: "Quality",
                },
              },
            }
          : {}),
      },
    },
    reviewBeforeGenerating: false,
  };
  return {
    settings,
    instruction: [
      ...instructions,
      `When generating an image, use only these endpoints: ${Array.from(new Set([defaultModel, textImageModel, detailedImageModel])).join(", ")}.`,
      `Always set quality low for ${textImageModel}. Generate one image. Do not try a different endpoint automatically after a failure or run paid tools to compare results.`,
    ].join(" "),
  };
}
