import { open, seal } from "./tokens";

const scope = "forma:media-download:v1";

function falMediaUrl(value: string) {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !url.pathname.startsWith("/files/") ||
    !(url.hostname === "fal.media" || url.hostname.endsWith(".fal.media"))
  )
    return null;
  return url;
}

export function falDownloadUrl(value: string) {
  if (!falMediaUrl(value)) return undefined;
  return "/api/download?token=" + seal(value, scope);
}

export function readFalDownload(token: string) {
  if (!token || token.length > 4000) return null;
  const value = open(token, scope);
  return value ? falMediaUrl(value) : null;
}
