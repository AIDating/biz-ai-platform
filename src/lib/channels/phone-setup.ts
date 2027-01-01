import { publicText } from "@/lib/channels/connection-test";
import { ELEVENLABS_VOICE_ID } from "@/lib/channels/elevenlabs";
import { CONNECTION_TEST_TIMEOUT_MS, fetchBounded, type HttpFetcher } from "@/lib/channels/fetch-bounded";
import { TENANT_PUBLIC_KEY, TWILIO_ACCOUNT_SID, TWILIO_PHONE_SID } from "@/lib/channels/sid";

export type WebhookStatus = "configured" | "other" | "missing";

export type TwilioListedNumber = {
  sid: string;
  phoneNumber: string;
  friendlyName: string;
  voiceEnabled: boolean;
  webhookStatus: WebhookStatus;
};

export type TwilioNumbersCode = "connected" | "missing" | "unauthorized" | "invalid" | "timeout" | "error";

export type TwilioNumbersResult = {
  ok: boolean;
  code: TwilioNumbersCode;
  numbers: TwilioListedNumber[];
};

export type TwilioWebhookCode =
  | "configured"
  | "missing"
  | "unauthorized"
  | "invalid"
  | "not_found"
  | "timeout"
  | "error";

export type TwilioWebhookResult = {
  ok: boolean;
  code: TwilioWebhookCode;
  phoneNumber: string;
  friendlyName: string;
};

export type ListedVoice = {
  voiceId: string;
  name: string;
  detail: string;
};

export type ElevenLabsVoicesCode = "connected" | "missing" | "unauthorized" | "timeout" | "error";

export type ElevenLabsVoicesResult = {
  ok: boolean;
  code: ElevenLabsVoicesCode;
  voices: ListedVoice[];
};

const TWILIO_API = "https://api.twilio.com/2010-04-01/Accounts";
const E164 = /^\+\d{8,15}$/;

function basicAuth(accountSid: string, authToken: string) {
  return `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function sameWebhook(left: string, right: string) {
  try {
    const a = new URL(left);
    const b = new URL(right);
    const path = (value: string) => value.replace(/\/+$/, "");
    return a.origin === b.origin && path(a.pathname) === path(b.pathname) && a.search === b.search;
  } catch {
    return false;
  }
}

/**
 * Webhook Twilio should call for this business.
 * The origin is the same one the dashboard shows (NEXT_PUBLIC_SITE_URL, or the
 * request origin). The path is built here. A caller cannot supply either piece.
 */
export function tenantPhoneWebhookUrl(origin: string, publicKey: string): string | null {
  if (!TENANT_PUBLIC_KEY.test(publicKey)) return null;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (parsed.username || parsed.password) return null;
  return `${parsed.origin}/api/channels/phone/${publicKey}`;
}

function webhookStatus(voiceUrl: unknown, expected: string): WebhookStatus {
  if (typeof voiceUrl !== "string" || !voiceUrl.trim()) return "missing";
  return sameWebhook(voiceUrl.trim(), expected) ? "configured" : "other";
}

function parseNumbers(data: unknown, secrets: string[], expectedWebhook: string): TwilioListedNumber[] | null {
  if (!data || typeof data !== "object") return null;
  const list = (data as { incoming_phone_numbers?: unknown }).incoming_phone_numbers;
  if (!Array.isArray(list)) return null;
  const numbers: TwilioListedNumber[] = [];
  const seen = new Set<string>();
  for (const item of list.slice(0, 50)) {
    if (!item || typeof item !== "object") continue;
    const record = item as {
      sid?: unknown;
      phone_number?: unknown;
      friendly_name?: unknown;
      voice_url?: unknown;
      capabilities?: { voice?: unknown };
    };
    const sid = String(record.sid ?? "").trim();
    if (!TWILIO_PHONE_SID.test(sid) || seen.has(sid)) continue;
    const phoneNumber = publicText(record.phone_number, secrets);
    if (!E164.test(phoneNumber)) continue;
    const capabilities = record.capabilities;
    const voiceEnabled =
      !capabilities || typeof capabilities !== "object" ? true : capabilities.voice !== false;
    seen.add(sid);
    numbers.push({
      sid,
      phoneNumber,
      friendlyName: publicText(record.friendly_name, secrets),
      voiceEnabled,
      webhookStatus: webhookStatus(record.voice_url, expectedWebhook),
    });
  }
  return numbers;
}

/**
 * Lists up to 50 incoming numbers. The Account SID is checked before it is
 * placed in the URL. The auth token is sent as a header and never copied out.
 */
export async function listTwilioNumbers(input: {
  accountSid: string;
  authToken: string;
  webhookUrl: string;
  fetcher?: HttpFetcher;
  timeoutMs?: number;
}): Promise<TwilioNumbersResult> {
  const accountSid = input.accountSid.trim();
  const authToken = input.authToken.trim();
  const empty: TwilioNumbersResult = { ok: false, code: "missing", numbers: [] };
  if (!accountSid || !authToken) return empty;
  if (!TWILIO_ACCOUNT_SID.test(accountSid)) return { ...empty, code: "invalid" };

  const result = await fetchBounded(
    input.fetcher ?? fetch,
    `${TWILIO_API}/${accountSid}/IncomingPhoneNumbers.json?PageSize=50`,
    {
      method: "GET",
      headers: { Authorization: basicAuth(accountSid, authToken), Accept: "application/json" },
      redirect: "manual",
      cache: "no-store",
    },
    input.timeoutMs ?? CONNECTION_TEST_TIMEOUT_MS,
  );
  if (result.timeout) return { ...empty, code: "timeout" };
  if (!("response" in result)) return { ...empty, code: "error" };
  const response = result.response;
  if (response.status === 401 || response.status === 403) return { ...empty, code: "unauthorized" };
  if (!response.ok) return { ...empty, code: "error" };
  const numbers = parseNumbers(await readJson(response), [authToken, accountSid], input.webhookUrl);
  if (!numbers) return { ...empty, code: "error" };
  return { ok: true, code: "connected", numbers };
}

/**
 * Sets VoiceUrl to the tenant webhook and VoiceMethod to POST.
 * Both SIDs are checked before they are placed in the URL. webhookUrl must
 * already be the server-built tenant URL.
 */
export async function configureTwilioVoiceWebhook(input: {
  accountSid: string;
  authToken: string;
  phoneNumberSid: string;
  webhookUrl: string;
  fetcher?: HttpFetcher;
  timeoutMs?: number;
}): Promise<TwilioWebhookResult> {
  const accountSid = input.accountSid.trim();
  const authToken = input.authToken.trim();
  const phoneNumberSid = input.phoneNumberSid.trim();
  const empty: TwilioWebhookResult = { ok: false, code: "missing", phoneNumber: "", friendlyName: "" };
  if (!accountSid || !authToken || !phoneNumberSid) return empty;
  if (!TWILIO_ACCOUNT_SID.test(accountSid) || !TWILIO_PHONE_SID.test(phoneNumberSid)) {
    return { ...empty, code: "invalid" };
  }
  let webhook: URL;
  try {
    webhook = new URL(input.webhookUrl);
  } catch {
    return { ...empty, code: "invalid" };
  }
  if (webhook.username || webhook.password) return { ...empty, code: "invalid" };
  if (webhook.protocol !== "https:" && webhook.protocol !== "http:") return { ...empty, code: "invalid" };
  if (!/^\/api\/channels\/phone\/pk_[A-Za-z0-9_-]{6,70}$/.test(webhook.pathname)) {
    return { ...empty, code: "invalid" };
  }

  const form = new URLSearchParams({ VoiceUrl: webhook.toString(), VoiceMethod: "POST" });
  const result = await fetchBounded(
    input.fetcher ?? fetch,
    `${TWILIO_API}/${accountSid}/IncomingPhoneNumbers/${phoneNumberSid}.json`,
    {
      method: "POST",
      headers: {
        Authorization: basicAuth(accountSid, authToken),
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
      redirect: "manual",
      cache: "no-store",
    },
    input.timeoutMs ?? CONNECTION_TEST_TIMEOUT_MS,
  );
  if (result.timeout) return { ...empty, code: "timeout" };
  if (!("response" in result)) return { ...empty, code: "error" };
  const response = result.response;
  if (response.status === 401 || response.status === 403) return { ...empty, code: "unauthorized" };
  if (response.status === 404) return { ...empty, code: "not_found" };
  if (!response.ok) return { ...empty, code: "error" };

  const data = await readJson(response);
  const record =
    data && typeof data === "object"
      ? (data as { phone_number?: unknown; friendly_name?: unknown; voice_url?: unknown; voice_method?: unknown })
      : null;
  if (!record) return { ...empty, code: "error" };
  const secrets = [authToken, accountSid];
  const voiceUrl = typeof record.voice_url === "string" ? record.voice_url : "";
  if (voiceUrl && !sameWebhook(voiceUrl, webhook.toString())) return { ...empty, code: "error" };
  const method = typeof record.voice_method === "string" ? record.voice_method.toUpperCase() : "POST";
  if (method !== "POST") return { ...empty, code: "error" };
  return {
    ok: true,
    code: "configured",
    phoneNumber: publicText(record.phone_number, secrets),
    friendlyName: publicText(record.friendly_name, secrets),
  };
}

function voiceDetail(record: { category?: unknown; labels?: unknown }, secrets: string[]) {
  const parts: string[] = [];
  const category = publicText(record.category, secrets);
  if (category) parts.push(category);
  if (record.labels && typeof record.labels === "object") {
    for (const value of Object.values(record.labels as Record<string, unknown>)) {
      if (typeof value !== "string" && typeof value !== "number") continue;
      const text = publicText(value, secrets);
      if (!text) continue;
      parts.push(text);
      if (parts.length >= 4) break;
    }
  }
  return parts.join(" · ").slice(0, 100);
}

function parseVoices(data: unknown, secrets: string[]): ListedVoice[] | null {
  if (!data || typeof data !== "object") return null;
  const list = (data as { voices?: unknown }).voices;
  if (!Array.isArray(list)) return null;
  const voices: ListedVoice[] = [];
  const seen = new Set<string>();
  for (const item of list.slice(0, 100)) {
    if (!item || typeof item !== "object") continue;
    const record = item as { voice_id?: unknown; name?: unknown; category?: unknown; labels?: unknown };
    const voiceId = String(record.voice_id ?? "").trim();
    if (!ELEVENLABS_VOICE_ID.test(voiceId) || seen.has(voiceId)) continue;
    if (secrets.some((secret) => secret.length >= 6 && voiceId.includes(secret))) continue;
    seen.add(voiceId);
    const name = publicText(record.name, secrets);
    voices.push({
      voiceId,
      name: name || voiceId,
      detail: voiceDetail(record, secrets),
    });
  }
  return voices;
}

/** Lists the tenant's ElevenLabs voices. The API key is a header, never a URL or a result field. */
export async function listElevenLabsVoices(input: {
  apiKey: string;
  fetcher?: HttpFetcher;
  timeoutMs?: number;
}): Promise<ElevenLabsVoicesResult> {
  const apiKey = input.apiKey.trim();
  const empty: ElevenLabsVoicesResult = { ok: false, code: "missing", voices: [] };
  if (!apiKey) return empty;

  const result = await fetchBounded(
    input.fetcher ?? fetch,
    "https://api.elevenlabs.io/v1/voices",
    {
      method: "GET",
      headers: { "xi-api-key": apiKey, Accept: "application/json" },
      redirect: "manual",
      cache: "no-store",
    },
    input.timeoutMs ?? CONNECTION_TEST_TIMEOUT_MS,
  );
  if (result.timeout) return { ...empty, code: "timeout" };
  if (!("response" in result)) return { ...empty, code: "error" };
  const response = result.response;
  if (response.status === 401 || response.status === 403) return { ...empty, code: "unauthorized" };
  if (!response.ok) return { ...empty, code: "error" };
  const voices = parseVoices(await readJson(response), [apiKey]);
  if (!voices) return { ...empty, code: "error" };
  return { ok: true, code: "connected", voices };
}
