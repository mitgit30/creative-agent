const imageModels = [
  "fal-ai/flux/schnell",
  "fal-ai/flux/dev",
  "fal-ai/nano-banana",
  "fal-ai/nano-banana-2",
  "openai/gpt-image-2",
];

export function defaultImageModel() {
  const model = process.env.FAL_DEFAULT_IMAGE_MODEL?.trim() ?? imageModels[0];
  if (!imageModels.includes(model)) {
    throw new Error(
      `Invalid FAL_DEFAULT_IMAGE_MODEL. Choose one of: ${imageModels.join(", ")}.`,
    );
  }
  return model;
}

export function falKey() {
  const key = process.env.FAL_KEY?.trim();
  if (!key)
    throw new Error(
      "Set FAL_KEY to a fal AGENT preset API key when AGENT_PROVIDER=fal.",
    );
  return key;
}

export function businessSkillEnabled() {
  const flag = process.env.FAL_BUSINESS_SKILL_ENABLED ?? "false";
  if (flag !== "true" && flag !== "false") {
    throw new Error("Invalid FAL_BUSINESS_SKILL_ENABLED. Use true or false.");
  }
  return flag === "true";
}

export function providerName(): "mock" | "fal" {
  defaultImageModel();
  businessSkillEnabled();
  const name = process.env.AGENT_PROVIDER ?? "mock";
  if (name === "fal") {
    falKey();
    return name;
  }
  if (name === "mock") return name;
  throw new Error("Invalid AGENT_PROVIDER. Use mock or fal.");
}
