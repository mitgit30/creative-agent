import { createFalClient } from "@fal-ai/client";
import nextEnv from "@next/env";
import { businessSkill } from "../lib/agent/business-skill.mjs";

nextEnv.loadEnvConfig(process.cwd(), true);

async function installSkill() {
  const credentials = process.env.FAL_KEY?.trim();
  if (!credentials)
    throw new Error("Set FAL_KEY to a fal AGENT preset key first.");

  const { skills } = createFalClient({ credentials }).agent;
  const options = { timeoutMs: 15_000 };
  const installed = (
    await skills.list({ search: businessSkill.name }, options)
  ).find((skill) => skill.name === businessSkill.name);
  if (installed) {
    if (
      installed.disabled ||
      installed.shadowed ||
      installed.origin !== "user"
    ) {
      throw new Error(
        "A disabled or conflicting skill has this name. Review it in your fal account before enabling Forma's skill.",
      );
    }
    if (installed.body.trim() !== businessSkill.body.trim()) {
      throw new Error(
        "The existing skill differs from the project version. Review it in your fal account before replacing it.",
      );
    }
    console.log("Forma’s local-business skill is already installed.");
    return;
  }

  const result = await skills.create(businessSkill, options);
  if (result.presetClash || result.skill?.name !== businessSkill.name) {
    throw new Error(
      "Fal did not confirm the expected skill. Review your installed skills before retrying.",
    );
  }
  console.log("Installed Forma’s local-business skill.");
}

try {
  await installSkill();
} catch (error) {
  const status = error?.status;
  const message =
    typeof status === "number"
      ? `Fal returned HTTP ${status}.`
      : error instanceof Error && error.name === "Error"
        ? error.message
        : "Fal could not complete the skill setup.";
  console.error(message);
  process.exitCode = 1;
}
