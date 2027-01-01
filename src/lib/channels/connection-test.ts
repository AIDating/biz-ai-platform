import { ELEVENLABS_VOICE_ID } from "@/lib/channels/elevenlabs";
import { CONNECTION_TEST_TIMEOUT_MS, fetchBounded, type HttpFetcher } from "@/lib/channels/fetch-bounded";
import { TWILIO_ACCOUNT_SID } from "@/lib/channels/sid";

export { TWILIO_ACCOUNT_SID };

/** Keep in sync with GRAPH_VERSION in whatsapp.ts. Read-only phone-number lookup. */
const GRAPH_VERSION = "v21.0";

export const WHATSAPP_PHONE_NUMBER_ID = /^\d{6,20}$/;

export type WhatsAppTestCode = "connected" | "missing" | "unauthorized" | "not_found" | "timeout" | "invalid" | "error";

export type WhatsAppTestResult = {
  ok: boolean;
  code: WhatsAppTestCode;
  displayPhoneNumber: string;
  verifiedName: string;
};

export type PhoneNumberStatus = "unchecked" | "voice" | "no_voice" | "missing" | "invalid" | "timeout" | "error";

export type TwilioTestCode = "connected" | "missing" | "unauthorized" | "not_found" | "timeout" | "invalid" | "error";

export type TwilioTestResult = {
  ok: boolean;
  code: TwilioTestCode;
  friendlyName: string;
  accountStatus: string;
  phoneNumber: string;
  phoneNumberStatus: PhoneNumberStatus;
};

export type ElevenLabsTestCode =
  | "connected"
  | "skipped"
  | "incomplete"
  | "unauthorized"
  | "not_found"
  | "timeout"
  | "invalid"
  | "error";

export type ElevenLabsTestResult = {
  ok: boolean;
  code: ElevenLabsTestCode;
  voiceName: string;
};

export type PhoneTestResult = {
  ok: boolean;
  twilio: TwilioTestResult;
  elevenLabs: ElevenLabsTestResult;
};

type SavedChannel = {
  fields: Record<string, string>;
  secrets: Record<string, string>;
};

export type WhatsAppTestBody = {
  phoneNumberId?: string;
  accessToken?: string;
};

export type PhoneTestBody = {
  accountSid?: string;
  authToken?: string;
  phoneNumber?: string;
  elevenLabsApiKey?: string;
  elevenLabsVoiceId?: string;
  clearElevenLabsApiKey?: boolean;
};

/** A visible field is taken from the form, including when the owner cleared it. */
function visible(submitted: unknown, saved: string | undefined) {
  if (typeof submitted !== "string") return (saved ?? "").trim();
  return submitted.trim();
}

/** An empty secret field keeps the encrypted value already stored. */
function secret(submitted: unknown, saved: string | undefined) {
  if (typeof submitted === "string" && submitted.trim()) return submitted.trim();
  return (saved ?? "").trim();
}

export function resolveWhatsAppTestInput(saved: SavedChannel, body: WhatsAppTestBody) {
  return {
    phoneNumberId: visible(body.phoneNumberId, saved.fields.phoneNumberId).replace(/\s+/g, ""),
    accessToken: secret(body.accessToken, saved.secrets.accessToken),
  };
}

export function resolvePhoneTestInput(saved: SavedChannel, body: PhoneTestBody) {
  const typedKey = typeof body.elevenLabsApiKey === "string" ? body.elevenLabsApiKey.trim() : "";
  const elevenLabsApiKey = typedKey
    ? typedKey
    : body.clearElevenLabsApiKey === true
      ? ""
      : (saved.secrets.elevenLabsApiKey ?? "").trim();
  return {
    accountSid: visible(body.accountSid, saved.fields.accountSid).replace(/\s+/g, ""),
    authToken: secret(body.authToken, saved.secrets.authToken),
    phoneNumber: visible(body.phoneNumber, saved.fields.phoneNumber),
    elevenLabsApiKey,
    elevenLabsVoiceId: visible(body.elevenLabsVoiceId, saved.fields.elevenLabsVoiceId),
  };
}

/** Drops control characters and anything that echoes a credential back. */
export function publicText(value: unknown, secrets: string[]) {
  const text = String(value ?? "")
    .replace(/[\u0000-\u001f]/g, " ")
    .trim()
    .slice(0, 80);
  if (!text) return "";
  const blocked = secrets.map((item) => item.trim()).filter((item) => item.length >= 6);
  if (blocked.some((item) => text.includes(item))) return "";
  return text;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function metaErrorCode(data: unknown) {
  if (!data || typeof data !== "object") return null;
  const record = data as { error?: { code?: unknown }; code?: unknown };
  const code = record.error?.code ?? record.code;
  return typeof code === "number" ? code : null;
}

export async function testWhatsAppConnection(input: {
  phoneNumberId: string;
  accessToken: string;
  fetcher?: HttpFetcher;
  timeoutMs?: number;
}): Promise<WhatsAppTestResult> {
  const phoneNumberId = input.phoneNumberId.trim();
  const accessToken = input.accessToken.trim();
  const empty: WhatsAppTestResult = { ok: false, code: "missing", displayPhoneNumber: "", verifiedName: "" };
  if (!phoneNumberId || !accessToken) return empty;
  if (!WHATSAPP_PHONE_NUMBER_ID.test(phoneNumberId)) {
    return { ...empty, code: "invalid" };
  }

  const result = await fetchBounded(
    input.fetcher ?? fetch,
    `https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}?fields=display_phone_number,verified_name`,
    { method: "GET", headers: { Authorization: `Bearer ${accessToken}` } },
    input.timeoutMs ?? CONNECTION_TEST_TIMEOUT_MS,
  );
  if (result.timeout) return { ...empty, code: "timeout" };
  if (!("response" in result)) return { ...empty, code: "error" };

  const data = await readJson(result.response);
  const secrets = [accessToken];
  if (result.response.ok && data && typeof data === "object" && !("error" in data)) {
    const record = data as { display_phone_number?: unknown; verified_name?: unknown };
    return {
      ok: true,
      code: "connected",
      displayPhoneNumber: publicText(record.display_phone_number, secrets),
      verifiedName: publicText(record.verified_name, secrets),
    };
  }

  const code = metaErrorCode(data);
  if (result.response.status === 401 || result.response.status === 403 || code === 190 || code === 102) {
    return { ...empty, code: "unauthorized" };
  }
  if (result.response.status === 404 || result.response.status === 400) {
    return { ...empty, code: "not_found" };
  }
  return { ...empty, code: "error" };
}

function normalizeDialNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/\D/g, "");
  // E.164 country codes never start with 0. A trunk prefix such as 0722… is a
  // local number; prefixing "+" would look up a different number and report it missing.
  if (digits.length < 8 || digits.length > 15 || digits.startsWith("0")) return "";
  return `+${digits}`;
}

function basicAuth(accountSid: string, authToken: string) {
  return `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`;
}

export async function testTwilioConnection(input: {
  accountSid: string;
  authToken: string;
  phoneNumber?: string;
  fetcher?: HttpFetcher;
  timeoutMs?: number;
}): Promise<TwilioTestResult> {
  const accountSid = input.accountSid.trim();
  const authToken = input.authToken.trim();
  const phoneNumber = (input.phoneNumber ?? "").trim();
  const empty: TwilioTestResult = {
    ok: false,
    code: "missing",
    friendlyName: "",
    accountStatus: "",
    phoneNumber: "",
    phoneNumberStatus: "unchecked",
  };
  if (!accountSid || !authToken) return empty;
  if (!TWILIO_ACCOUNT_SID.test(accountSid)) return { ...empty, code: "invalid" };

  const fetcher = input.fetcher ?? fetch;
  const timeoutMs = input.timeoutMs ?? CONNECTION_TEST_TIMEOUT_MS;
  const headers = { Authorization: basicAuth(accountSid, authToken) };
  const account = await fetchBounded(
    fetcher,
    `https://api.twilio.com/2010-04-01/Accounts/${accountSid}.json`,
    { method: "GET", headers },
    timeoutMs,
  );
  if (account.timeout) return { ...empty, code: "timeout" };
  if (!("response" in account)) return { ...empty, code: "error" };
  const accountBody = await readJson(account.response);
  if (account.response.status === 401 || account.response.status === 403) {
    return { ...empty, code: "unauthorized" };
  }
  if (account.response.status === 404) return { ...empty, code: "not_found" };
  if (!account.response.ok || !accountBody || typeof accountBody !== "object") {
    return { ...empty, code: "error" };
  }

  const record = accountBody as { friendly_name?: unknown; status?: unknown };
  const secrets = [authToken, accountSid];
  const connected: TwilioTestResult = {
    ok: true,
    code: "connected",
    friendlyName: publicText(record.friendly_name, secrets),
    accountStatus: publicText(record.status, secrets),
    phoneNumber: "",
    phoneNumberStatus: "unchecked",
  };
  if (!phoneNumber) return connected;

  const dial = normalizeDialNumber(phoneNumber);
  if (!dial) return { ...connected, phoneNumber, phoneNumberStatus: "invalid" };

  const listed = await fetchBounded(
    fetcher,
    `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/IncomingPhoneNumbers.json?PhoneNumber=${encodeURIComponent(dial)}`,
    { method: "GET", headers },
    timeoutMs,
  );
  if (listed.timeout) return { ...connected, phoneNumber: dial, phoneNumberStatus: "timeout" };
  if (!("response" in listed) || !listed.response.ok) {
    return { ...connected, phoneNumber: dial, phoneNumberStatus: "error" };
  }
  const listBody = await readJson(listed.response);
  const numbers =
    listBody && typeof listBody === "object"
      ? (listBody as { incoming_phone_numbers?: unknown }).incoming_phone_numbers
      : null;
  if (!Array.isArray(numbers) || numbers.length === 0) {
    return { ...connected, phoneNumber: dial, phoneNumberStatus: "missing" };
  }
  const voice = numbers.some((item) => {
    const capabilities = (item as { capabilities?: { voice?: unknown } } | null)?.capabilities;
    if (!capabilities || typeof capabilities !== "object") return true;
    return capabilities.voice !== false;
  });
  return {
    ...connected,
    phoneNumber: dial,
    phoneNumberStatus: voice ? "voice" : "no_voice",
  };
}

export async function testElevenLabsConnection(input: {
  apiKey: string;
  voiceId: string;
  fetcher?: HttpFetcher;
  timeoutMs?: number;
}): Promise<ElevenLabsTestResult> {
  const apiKey = input.apiKey.trim();
  const voiceId = input.voiceId.trim();
  if (!apiKey && !voiceId) return { ok: true, code: "skipped", voiceName: "" };
  if (!apiKey || !voiceId) return { ok: false, code: "incomplete", voiceName: "" };
  if (!ELEVENLABS_VOICE_ID.test(voiceId)) return { ok: false, code: "invalid", voiceName: "" };

  const result = await fetchBounded(
    input.fetcher ?? fetch,
    `https://api.elevenlabs.io/v1/voices/${voiceId}`,
    { method: "GET", headers: { "xi-api-key": apiKey } },
    input.timeoutMs ?? CONNECTION_TEST_TIMEOUT_MS,
  );
  if (result.timeout) return { ok: false, code: "timeout", voiceName: "" };
  if (!("response" in result)) return { ok: false, code: "error", voiceName: "" };
  const data = await readJson(result.response);
  if (result.response.status === 401 || result.response.status === 403) {
    return { ok: false, code: "unauthorized", voiceName: "" };
  }
  if (result.response.status === 404) return { ok: false, code: "not_found", voiceName: "" };
  if (!result.response.ok || !data || typeof data !== "object") {
    return { ok: false, code: "error", voiceName: "" };
  }
  const name = publicText((data as { name?: unknown }).name, [apiKey]);
  return { ok: true, code: "connected", voiceName: name };
}

export async function testPhoneConnection(input: {
  accountSid: string;
  authToken: string;
  phoneNumber?: string;
  elevenLabsApiKey?: string;
  elevenLabsVoiceId?: string;
  fetcher?: HttpFetcher;
  timeoutMs?: number;
}): Promise<PhoneTestResult> {
  const elevenLabs = testElevenLabsConnection({
    apiKey: input.elevenLabsApiKey ?? "",
    voiceId: input.elevenLabsVoiceId ?? "",
    fetcher: input.fetcher,
    timeoutMs: input.timeoutMs,
  });
  const twilio = await testTwilioConnection(input);
  return { ok: twilio.ok, twilio, elevenLabs: await elevenLabs };
}
