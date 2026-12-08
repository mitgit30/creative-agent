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
    Boolean(brief.headline.trim()) &&
    brief.headline.length <= posterLimits.headline
  );
}

export function wantsPoster(prompt: string) {
  if (/\b(poster|flyer|leaflet)\b/i.test(prompt)) return true;
  if (/\b(photo|photograph|photography)\b/i.test(prompt)) return false;
  return (
    /\b(offer|sale|discount|promotion|announcement|special|opening|pre[ -]?orders?)\b/i.test(
      prompt,
    ) &&
    /\b(caf[eé]|coffee|baker(?:y|ies)|cake|shop|store|business|restaurant|salon|barber|instagram)(?!\p{L})/iu.test(
      prompt,
    )
  );
}

export function posterDefaults(prompt: string): PosterBrief {
  const labeled = [
    ...prompt.matchAll(
      /\b(business name|shop name|caf[eé] name|bakery name|headline|offer)\s*:\s*(.+?)(?=[,;\n]\s*(?:business name|shop name|caf[eé] name|bakery name|headline|offer)\s*:|[;\n]|$)/gi,
    ),
  ];
  const business =
    labeled.find((entry) => /name$/i.test(entry[1]))?.[2] ??
    prompt.match(/(?:called|named)\s*["“]([^"”]+)["”]/i)?.[1] ??
    "";
  const headline =
    labeled.find((entry) => /^(headline|offer)$/i.test(entry[1]))?.[2] ??
    prompt.match(/(?:say|read|headline)\s*["“]([^"”]+)["”]/i)?.[1] ??
    "";
  const format = /\b(story|stories|9:16)\b/i.test(prompt)
    ? "story"
    : /\b(print|a[345])\b/i.test(prompt)
      ? "print"
      : "post";
  return {
    format,
    business: business.trim().slice(0, posterLimits.business),
    headline: headline.trim().slice(0, posterLimits.headline),
  };
}
