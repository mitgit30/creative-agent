import { createHmac, timingSafeEqual } from "node:crypto";
import { falKey } from "./env";

function sign(value: string, scope: string) {
  return createHmac("sha256", falKey())
    .update(JSON.stringify([scope, value]))
    .digest("base64url");
}

export function seal(value: string, scope: string) {
  return Buffer.from(value).toString("base64url") + "." + sign(value, scope);
}

export function open(token: string, scope: string) {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const value = Buffer.from(encoded, "base64url").toString("utf8");
  const received = Buffer.from(signature);
  const expected = Buffer.from(sign(value, scope));
  return received.length === expected.length &&
    timingSafeEqual(received, expected)
    ? value
    : null;
}
