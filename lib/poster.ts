export const posterFormats = {
  post: { label: "Instagram post", width: 1080, height: 1350, ratio: "4:5" },
  story: { label: "Story", width: 1080, height: 1920, ratio: "9:16" },
  print: {
    label: "Print",
    width: 1240,
    height: 1754,
    ratio: "A-series portrait",
  },
} as const;

export type PosterFormat = keyof typeof posterFormats;
export type PosterBrief = {
  format: PosterFormat;
  business: string;
  headline: string;
};

export const posterLimits = { business: 60, headline: 120 };

export function isPosterBrief(value: unknown): value is PosterBrief {
  if (!value || typeof value !== "object") return false;
  const brief = value as Partial<PosterBrief>;
  return (
    typeof brief.format === "string" &&
    Object.hasOwn(posterFormats, brief.format) &&
    typeof brief.business === "string" &&
    brief.business.length <= posterLimits.business &&
    typeof brief.headline === "string" &&
    brief.headline.length <= posterLimits.headline &&
    Boolean(brief.headline.trim() || brief.business.trim())
  );
}
