import { createHmac, timingSafeEqual } from "node:crypto";

const LIFETIME_MS = 60 * 60 * 1000;

function sign(payload: string) {
  const secret = process.env["PREVIEW_LINK_SECRET"];
  if (!secret) throw new Error("Previews are not set up.");
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** A one-hour pass to see one unpublished item on its real page. */
export function createPreviewToken(kind: string, slug: string, now = Date.now()) {
  const expires = now + LIFETIME_MS;
  return `${expires}.${sign(`${kind}|${slug}|${expires}`)}`;
}

export function isPreviewTokenValid(token: string, kind: string, slug: string, now = Date.now()) {
  const [expires = "", signature = ""] = token.split(".");
  if (!/^\d+$/.test(expires) || Number(expires) < now) return false;
  const expected = Buffer.from(sign(`${kind}|${slug}|${expires}`));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
