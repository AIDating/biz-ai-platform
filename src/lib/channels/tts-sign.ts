import { createHmac, timingSafeEqual } from "node:crypto";

/** Twilio has a few minutes to fetch the clip. Longer links are rejected. */
export const TTS_TTL_MS = 10 * 60 * 1000;
const TTS_MAX_SKEW_MS = 15 * 60 * 1000;

function signingKey() {
  const secret = process.env.SESSION_SECRET ?? "";
  return secret.length >= 16 ? secret : "dev-only-session-secret";
}

export function signTtsRequest(input: { publicKey: string; nonce: string; exp: number }) {
  const payload = `${input.publicKey}.${input.nonce}.${input.exp}`;
  return createHmac("sha256", signingKey()).update(payload, "utf8").digest("base64url");
}

/** True only for an unexpired, untampered link bound to this business. */
export function verifyTtsRequest(input: {
  publicKey: string;
  nonce: string;
  exp: number;
  sig: string;
  now?: number;
}) {
  if (!input.publicKey || !input.nonce || !input.sig) return false;
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(input.nonce)) return false;
  if (!Number.isFinite(input.exp)) return false;
  const now = input.now ?? Date.now();
  if (input.exp < now) return false;
  if (input.exp > now + TTS_MAX_SKEW_MS) return false;
  const expected = signTtsRequest(input);
  const given = Buffer.from(input.sig);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length) return false;
  return timingSafeEqual(given, wanted);
}

export function ttsPlaybackUrl(input: { origin: string; publicKey: string; nonce: string; exp: number }) {
  const origin = input.origin.replace(/\/+$/, "");
  const url = new URL(`${origin}/api/channels/phone/${encodeURIComponent(input.publicKey)}/tts`);
  url.searchParams.set("nonce", input.nonce);
  url.searchParams.set("exp", String(input.exp));
  url.searchParams.set("sig", signTtsRequest(input));
  return url.toString();
}
