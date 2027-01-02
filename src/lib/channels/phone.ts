import { createHmac, timingSafeEqual } from "node:crypto";
import { handleInbound } from "@/lib/chat";
import { basePrisma } from "@/lib/db";
import { hasPremiumPlan } from "@/lib/billing";
import { getTenantPlan } from "@/lib/plan-access";
import { synthesizeElevenLabs } from "@/lib/channels/elevenlabs";
import type { HttpFetcher } from "@/lib/channels/fetch-bounded";
import { readChannelSecrets } from "@/lib/channels/store";
import { storeTtsClip } from "@/lib/channels/tts-audio";
import { ttsPlaybackUrl } from "@/lib/channels/tts-sign";
import { captureException } from "@/lib/monitoring/capture";
import { findTenantByPublicKey } from "@/lib/tenants";
import { publicSiteOrigin } from "@/lib/site-origin";

/**
 * Phone AI adapter, Twilio-compatible.
 *
 * Twilio (or any gateway that speaks the same form) posts each speech turn to
 * /api/channels/phone/<publicKey> with X-Twilio-Signature. We answer with TwiML:
 * speak the agent reply, then listen for the next sentence. When the tenant has
 * an ElevenLabs API key and Voice ID, the reply is an mp3 played with <Play>.
 * If ElevenLabs is missing, slow, or returns an error, the reply falls back to
 * Twilio <Say> so the call still completes. The booking plan is the shared one.
 */

const MAX_SPEECH_CHARS = 2000;

/** Twilio: base64(HMAC-SHA1(authToken, fullUrl + sortedKeyValuePairs)). */
export function twilioSignature(url: string, params: Record<string, string>, authToken: string) {
  const payload = Object.keys(params)
    .sort()
    .reduce((acc, key) => acc + key + params[key], url);
  return createHmac("sha1", authToken).update(payload, "utf8").digest("base64");
}

export function verifyTwilioSignature(input: {
  url: string;
  params: Record<string, string>;
  signature: string | null;
  authToken: string;
}) {
  if (!input.signature || !input.authToken) return false;
  const expected = twilioSignature(input.url, input.params, input.authToken);
  const given = Buffer.from(input.signature, "utf8");
  const wanted = Buffer.from(expected, "utf8");
  if (given.length !== wanted.length) return false;
  return timingSafeEqual(given, wanted);
}

export function parseFormBody(rawBody: string): Record<string, string> {
  const params = new URLSearchParams(rawBody);
  const out: Record<string, string> = {};
  for (const [key, value] of params.entries()) out[key] = value;
  return out;
}

export type PhoneTurn = {
  callSid: string;
  from: string;
  to: string;
  speech: string;
};

export function parsePhoneTurn(params: Record<string, string>): PhoneTurn | null {
  const callSid = (params.CallSid ?? "").trim();
  const from = (params.From ?? "").trim();
  if (!callSid || !from) return null;
  return {
    callSid,
    from,
    to: (params.To ?? "").trim(),
    speech: (params.SpeechResult ?? "").trim().slice(0, MAX_SPEECH_CHARS),
  };
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Says the reply, then keeps the line open for the next sentence. */
export function twimlReply(reply: string, options?: { language?: string; gather?: boolean }) {
  const language = options?.language ?? "ro-RO";
  const gather = options?.gather === false ? "" : `<Gather input="speech" language="${language}" speechTimeout="auto" />`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Response>",
    `<Say language="${language}">${escapeXml(reply.slice(0, 1200))}</Say>`,
    gather,
    "</Response>",
  ].join("");
}

/** Plays a signed audio URL, then keeps the line open for the next sentence. */
export function twimlPlay(url: string, options?: { language?: string; gather?: boolean }) {
  const language = options?.language ?? "ro-RO";
  const gather = options?.gather === false ? "" : `<Gather input="speech" language="${language}" speechTimeout="auto" />`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Response>",
    `<Play>${escapeXml(url)}</Play>`,
    gather,
    "</Response>",
  ].join("");
}

export function hangupTwiml(message: string, options?: { language?: string }) {
  const language = options?.language ?? "ro-RO";
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Response>",
    `<Say language="${language}">${escapeXml(message.slice(0, 1200))}</Say>`,
    "<Hangup />",
    "</Response>",
  ].join("");
}

export type PhoneWebhookResult = { status: number; body: string; contentType: string };

function twiml(status: number, body: string): PhoneWebhookResult {
  return { status, body, contentType: "text/xml; charset=utf-8" };
}

async function spokenTwiml(input: {
  reply: string;
  tenantId: string;
  publicKey: string;
  requestUrl: string;
  apiKey: string;
  voiceId: string;
  fetcher?: HttpFetcher;
}) {
  if (!input.apiKey || !input.voiceId) return twimlReply(input.reply);
  try {
    // Tests set this so a hung provider falls back without waiting out the live-call budget.
    const override = Number(process.env.ELEVENLABS_CALL_TIMEOUT_MS);
    const audio = await synthesizeElevenLabs({
      apiKey: input.apiKey,
      voiceId: input.voiceId,
      text: input.reply,
      timeoutMs: Number.isFinite(override) && override > 0 ? override : undefined,
      fetcher: input.fetcher,
    });
    if (!audio.ok) return twimlReply(input.reply);
    const clip = await storeTtsClip({ tenantId: input.tenantId, audio: audio.audio });
    if (!clip) return twimlReply(input.reply);
    const playUrl = ttsPlaybackUrl({
      origin: publicSiteOrigin(input.requestUrl),
      publicKey: input.publicKey,
      nonce: clip.nonce,
      exp: clip.exp,
    });
    return twimlPlay(playUrl);
  } catch {
    return twimlReply(input.reply);
  }
}

export async function handlePhoneWebhook(input: {
  publicKey: string;
  url: string;
  rawBody: string;
  signature: string | null;
  fetcher?: HttpFetcher;
}): Promise<PhoneWebhookResult> {
  const tenant = await findTenantByPublicKey(input.publicKey);
  if (!tenant) return twiml(404, hangupTwiml("Numărul nu este configurat."));

  const config = await readChannelSecrets(tenant.id, "phone");
  if (!config.enabled) return twiml(403, hangupTwiml("Acest canal este oprit."));
  if (!config.secrets.authToken) return twiml(503, hangupTwiml("Canalul nu este configurat."));

  const params = parseFormBody(input.rawBody);
  const valid = verifyTwilioSignature({
    url: input.url,
    params,
    signature: input.signature,
    authToken: config.secrets.authToken,
  });
  if (!valid) return twiml(401, hangupTwiml("Semnătură invalidă."));

  const turn = parsePhoneTurn(params);
  if (!turn) return twiml(400, hangupTwiml("Cerere incompletă."));

  if (!hasPremiumPlan(await getTenantPlan(tenant.id))) {
    return twiml(403, hangupTwiml("Recepția automată este disponibilă în planul Premium Services."));
  }

  // One row per spoken turn keeps an audit trail, and a retried request cannot
  // answer the caller twice.
  const previous = await basePrisma.channelEvent.count({
    where: { tenantId: tenant.id, channel: "phone", externalId: { startsWith: `${turn.callSid}:` } },
  });
  const externalId = `${turn.callSid}:${previous + 1}`;
  await basePrisma.channelEvent.create({
    data: {
      tenantId: tenant.id,
      channel: "phone",
      externalId,
      kind: "call",
      status: "received",
      detail: turn.from.replace(/\D/g, "").slice(-4),
    },
  });

  try {
    const result = await handleInbound({
      tenantId: tenant.id,
      channel: "phone",
      visitorKey: `phone-${turn.from.replace(/\D/g, "")}`,
      // Silence on the first turn: let the agent open with its greeting.
      text: turn.speech || "Bună!",
    });
    await basePrisma.channelEvent.updateMany({
      where: { tenantId: tenant.id, channel: "phone", externalId },
      data: { status: "replied" },
    });
    return twiml(
      200,
      await spokenTwiml({
        reply: result.reply,
        tenantId: tenant.id,
        publicKey: tenant.publicKey,
        requestUrl: input.url,
        apiKey: config.secrets.elevenLabsApiKey ?? "",
        voiceId: config.fields.elevenLabsVoiceId ?? "",
        fetcher: input.fetcher,
      }),
    );
  } catch (error) {
    await basePrisma.channelEvent.updateMany({
      where: { tenantId: tenant.id, channel: "phone", externalId },
      data: { status: "failed" },
    });
    await captureException(error, { area: "phone-webhook" });
    return twiml(200, twimlReply("Îmi pare rău, am o problemă tehnică. Vă rog sunați din nou."));
  }
}
