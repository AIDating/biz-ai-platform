import { z } from "zod";
import { resolvePhoneTestInput } from "@/lib/channels/connection-test";
import type { HttpFetcher } from "@/lib/channels/fetch-bounded";
import {
  configureTwilioVoiceWebhook,
  listElevenLabsVoices,
  listTwilioNumbers,
  tenantPhoneWebhookUrl,
} from "@/lib/channels/phone-setup";
import {
  describeElevenLabsVoices,
  describeTwilioNumbers,
  describeTwilioWebhook,
  type NumbersResponse,
  type PhoneSetupCopy,
  type VoicesResponse,
  type WebhookResponse,
} from "@/lib/channels/phone-setup-messages";
import { readChannelSecrets } from "@/lib/channels/store";
import { rateLimit } from "@/lib/rate-limit";
import { TWILIO_ACCOUNT_SID, TWILIO_PHONE_SID } from "@/lib/channels/sid";

export const PHONE_SETUP_LIMIT = 12;
export const PHONE_SETUP_WINDOW_MS = 60_000;

const credentialsSchema = z.object({
  accountSid: z.string().max(80).optional(),
  authToken: z.string().max(200).optional(),
  phoneNumberSid: z.string().max(80).optional(),
  elevenLabsApiKey: z.string().max(400).optional(),
  clearElevenLabsApiKey: z.boolean().optional(),
});

export type PhoneSetupUser = { id: string; tenantId: string; publicKey: string } | null;

export type SetupHttpResult<T> = { status: number; retryAfterSec?: number; body: T };

type CommonInput = {
  user: PhoneSetupUser;
  premium: boolean;
  clientKey: string;
  origin: string;
  body: unknown;
  copy: PhoneSetupCopy;
  fetcher?: HttpFetcher;
  timeoutMs?: number;
};

function sourceOf(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return {};
  return body;
}

type Block = { status: number; retryAfterSec?: number; code: string; message: string };

function guard(input: CommonInput, action: "numbers" | "webhook" | "voices"): Block | null {
  const limited = rateLimit(
    `phone-setup:${action}:${input.clientKey}`.slice(0, 180),
    PHONE_SETUP_LIMIT,
    PHONE_SETUP_WINDOW_MS,
  );
  if (!limited.ok) {
    return {
      status: 429,
      retryAfterSec: limited.retryAfterSec,
      code: "rate_limited",
      message: input.copy.access.rateLimited,
    };
  }
  if (!input.user?.tenantId) {
    return { status: 401, code: "unauthenticated", message: input.copy.access.unauthenticated };
  }
  if (!input.premium) {
    return { status: 403, code: "plan_not_included", message: input.copy.access.plan };
  }
  return null;
}

function deniedNumbers(copy: PhoneSetupCopy, code: string, message: string): NumbersResponse {
  return { ok: false, code, message, numbers: [] };
}

function deniedVoices(copy: PhoneSetupCopy, code: string, message: string): VoicesResponse {
  return { ok: false, code, message, voices: [] };
}

/**
 * Lists Twilio numbers for the signed-in Premium tenant.
 * A blank auth token keeps the saved encrypted token. The response has no secrets.
 * The webhook URL used to label each number is computed here, never taken from the body.
 */
export async function runListTwilioNumbers(input: CommonInput): Promise<SetupHttpResult<NumbersResponse>> {
  const blocked = guard(input, "numbers");
  if (blocked) {
    return {
      status: blocked.status,
      retryAfterSec: blocked.retryAfterSec,
      body: deniedNumbers(input.copy, blocked.code, blocked.message),
    };
  }
  const user = input.user;
  if (!user) return { status: 401, body: deniedNumbers(input.copy, "unauthenticated", input.copy.access.unauthenticated) };

  const parsed = credentialsSchema.safeParse(sourceOf(input.body));
  if (!parsed.success) {
    return { status: 400, body: deniedNumbers(input.copy, "invalid", input.copy.access.invalid) };
  }
  const saved = await readChannelSecrets(user.tenantId, "phone");
  const resolved = resolvePhoneTestInput(saved, parsed.data);
  const accountSid = resolved.accountSid.trim();
  if (accountSid && !TWILIO_ACCOUNT_SID.test(accountSid)) {
    return { status: 400, body: deniedNumbers(input.copy, "invalid", input.copy.easy.numbersInvalid) };
  }
  const webhookUrl = tenantPhoneWebhookUrl(input.origin, user.publicKey);
  if (!webhookUrl) {
    return { status: 400, body: deniedNumbers(input.copy, "invalid", input.copy.access.invalid) };
  }
  const result = await listTwilioNumbers({
    accountSid,
    authToken: resolved.authToken,
    webhookUrl,
    fetcher: input.fetcher,
    timeoutMs: input.timeoutMs,
  });
  return { status: 200, body: describeTwilioNumbers(input.copy, result) };
}

/**
 * Points the chosen Twilio number at this tenant's voice webhook.
 * phoneNumberSid and accountSid must match the Twilio SID shapes before any request.
 * A webhook URL in the body is ignored.
 */
export async function runConfigureTwilioWebhook(input: CommonInput): Promise<SetupHttpResult<WebhookResponse>> {
  const blocked = guard(input, "webhook");
  if (blocked) {
    return {
      status: blocked.status,
      retryAfterSec: blocked.retryAfterSec,
      body: { ok: false, code: blocked.code, message: blocked.message },
    };
  }
  const user = input.user;
  if (!user) {
    return { status: 401, body: { ok: false, code: "unauthenticated", message: input.copy.access.unauthenticated } };
  }

  const parsed = credentialsSchema.safeParse(sourceOf(input.body));
  if (!parsed.success) {
    return { status: 400, body: { ok: false, code: "invalid", message: input.copy.access.invalid } };
  }
  const phoneNumberSid = (parsed.data.phoneNumberSid ?? "").trim();
  if (phoneNumberSid && !TWILIO_PHONE_SID.test(phoneNumberSid)) {
    return { status: 400, body: { ok: false, code: "invalid", message: input.copy.easy.webhookInvalid } };
  }
  const saved = await readChannelSecrets(user.tenantId, "phone");
  const resolved = resolvePhoneTestInput(saved, parsed.data);
  const accountSid = resolved.accountSid.trim();
  if (accountSid && !TWILIO_ACCOUNT_SID.test(accountSid)) {
    return { status: 400, body: { ok: false, code: "invalid", message: input.copy.easy.numbersInvalid } };
  }
  const webhookUrl = tenantPhoneWebhookUrl(input.origin, user.publicKey);
  if (!webhookUrl) {
    return { status: 400, body: { ok: false, code: "invalid", message: input.copy.access.invalid } };
  }
  const result = await configureTwilioVoiceWebhook({
    accountSid,
    authToken: resolved.authToken,
    phoneNumberSid,
    webhookUrl,
    fetcher: input.fetcher,
    timeoutMs: input.timeoutMs,
  });
  return { status: 200, body: describeTwilioWebhook(input.copy, result) };
}

/**
 * Lists ElevenLabs voices for the signed-in Premium tenant.
 * A blank key keeps the saved encrypted key. The key is never returned.
 */
export async function runListElevenLabsVoices(input: CommonInput): Promise<SetupHttpResult<VoicesResponse>> {
  const blocked = guard(input, "voices");
  if (blocked) {
    return {
      status: blocked.status,
      retryAfterSec: blocked.retryAfterSec,
      body: deniedVoices(input.copy, blocked.code, blocked.message),
    };
  }
  const user = input.user;
  if (!user) return { status: 401, body: deniedVoices(input.copy, "unauthenticated", input.copy.access.unauthenticated) };

  const parsed = credentialsSchema.safeParse(sourceOf(input.body));
  if (!parsed.success) {
    return { status: 400, body: deniedVoices(input.copy, "invalid", input.copy.access.invalid) };
  }
  const saved = await readChannelSecrets(user.tenantId, "phone");
  const resolved = resolvePhoneTestInput(saved, parsed.data);
  const result = await listElevenLabsVoices({
    apiKey: resolved.elevenLabsApiKey,
    fetcher: input.fetcher,
    timeoutMs: input.timeoutMs,
  });
  return { status: 200, body: describeElevenLabsVoices(input.copy, result) };
}
