import { describe, expect, it } from "vitest";
import { ro } from "@/i18n/ro";
import { connectionCopy } from "@/lib/channels/connection-messages";
import { runChannelConnectionTest } from "@/lib/channels/connection-run";
import { readChannelConfig, readChannelSecrets, saveChannelConfig } from "@/lib/channels/store";
import { handlePhoneWebhook, twilioSignature, parseFormBody, twimlPlay } from "@/lib/channels/phone";
import { readSignedTtsAudio } from "@/lib/channels/tts-audio";
import { signTtsRequest } from "@/lib/channels/tts-sign";
import { basePrisma } from "@/lib/db";
import type { HttpFetcher } from "@/lib/channels/fetch-bounded";
import { createTenant } from "./helpers";

const AUTH_TOKEN = "twilio-auth-token";
const EL_KEY = "elevenlabs-key-sentinel-42";
const VOICE_ID = "21m00Tcm4TlvDq8ikWAM";
const ACCESS_TOKEN = "EAAG-saved-access-token";
const AUDIO = Buffer.from("ID3fake-mp3-payload-with-enough-bytes!!");

function form(fields: Record<string, string>) {
  return new URLSearchParams(fields).toString();
}

async function configurePhone(
  tenantId: string,
  extra?: { elevenLabsApiKey?: string; elevenLabsVoiceId?: string },
) {
  await saveChannelConfig(tenantId, "phone", {
    fields: {
      accountSid: `AC${"0123456789abcdef".repeat(2)}`,
      phoneNumber: "+40722123456",
      ...(extra?.elevenLabsVoiceId ? { elevenLabsVoiceId: extra.elevenLabsVoiceId } : {}),
    },
    secrets: {
      authToken: AUTH_TOKEN,
      ...(extra?.elevenLabsApiKey ? { elevenLabsApiKey: extra.elevenLabsApiKey } : {}),
    },
    enabled: true,
  });
}

function signedCall(publicKey: string, callSid: string) {
  const url = `https://redline.test/api/channels/phone/${publicKey}`;
  const body = form({
    CallSid: callSid,
    From: "+40755555555",
    To: "+40722123456",
    SpeechResult: "Care este programul?",
  });
  return {
    url,
    body,
    signature: twilioSignature(url, parseFormBody(body), AUTH_TOKEN),
  };
}

describe("elevenlabs credential storage", () => {
  it("encrypts the API key, masks it, replaces it, and clears it without touching Twilio", async () => {
    const tenant = await createTenant("EL Keys");
    await configurePhone(tenant.id, { elevenLabsApiKey: EL_KEY, elevenLabsVoiceId: VOICE_ID });

    const row = await basePrisma.integration.findFirst({ where: { tenantId: tenant.id, channel: "phone" } });
    expect(row?.configJson).not.toContain(EL_KEY);
    expect(row?.configJson).not.toContain(AUTH_TOKEN);
    expect(row?.configJson).toContain(VOICE_ID);

    const view = await readChannelConfig(tenant.id, "phone");
    expect(view.secretHints.elevenLabsApiKey).toBe(`••••${EL_KEY.slice(-4)}`);
    expect(view.fields.elevenLabsVoiceId).toBe(VOICE_ID);
    expect(JSON.stringify(view)).not.toContain(EL_KEY);

    await saveChannelConfig(tenant.id, "phone", {
      fields: { elevenLabsVoiceId: VOICE_ID },
      secrets: { elevenLabsApiKey: "", authToken: "" },
      enabled: true,
    });
    expect((await readChannelSecrets(tenant.id, "phone")).secrets.elevenLabsApiKey).toBe(EL_KEY);
    expect((await readChannelSecrets(tenant.id, "phone")).secrets.authToken).toBe(AUTH_TOKEN);

    await saveChannelConfig(tenant.id, "phone", {
      fields: { elevenLabsVoiceId: "" },
      secrets: { elevenLabsApiKey: "replacement-key-7777", authToken: "" },
      clearSecrets: ["elevenLabsApiKey"],
      enabled: true,
    });
    const replaced = await readChannelSecrets(tenant.id, "phone");
    expect(replaced.secrets.elevenLabsApiKey).toBe("replacement-key-7777");
    expect(replaced.secrets.authToken).toBe(AUTH_TOKEN);
    expect(replaced.fields.elevenLabsVoiceId).toBe("");

    await saveChannelConfig(tenant.id, "phone", {
      fields: {},
      secrets: { elevenLabsApiKey: "" },
      clearSecrets: ["elevenLabsApiKey"],
      enabled: true,
    });
    const cleared = await readChannelSecrets(tenant.id, "phone");
    expect(cleared.secrets.elevenLabsApiKey).toBeUndefined();
    expect(cleared.secrets.authToken).toBe(AUTH_TOKEN);
    expect((await readChannelConfig(tenant.id, "phone")).secretHints.elevenLabsApiKey).toBeUndefined();
  });
});

describe("phone call elevenlabs playback", () => {
  it("plays a signed clip and serves it only for that signature", async () => {
    const previous = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = "https://calls.example.com/";
    try {
      const tenant = await createTenant("EL Play", { subscriptionPlan: "premium" });
      await configurePhone(tenant.id, { elevenLabsApiKey: EL_KEY, elevenLabsVoiceId: VOICE_ID });
      const call = signedCall(tenant.publicKey, "CA-play-1");
      let headerKey = "";
      const fetcher: HttpFetcher = async (url, init) => {
        headerKey = new Headers(init?.headers).get("xi-api-key") ?? "";
        expect(String(url)).toBe(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`);
        expect(String(url)).not.toContain(EL_KEY);
        return new Response(new Uint8Array(AUDIO), { status: 200, headers: { "content-type": "audio/mpeg" } });
      };

      const result = await handlePhoneWebhook({ ...call, publicKey: tenant.publicKey, rawBody: call.body, fetcher });
      expect(result.status).toBe(200);
      expect(result.body).toContain("<Play>");
      expect(result.body).not.toContain("<Say");
      expect(result.body).toContain("<Gather");
      expect(result.body).not.toContain(EL_KEY);
      expect(headerKey).toBe(EL_KEY);

      const play = (result.body.match(/<Play>([^<]+)<\/Play>/)?.[1] ?? "").replace(/&amp;/g, "&");
      const parsed = new URL(play);
      expect(parsed.origin).toBe("https://calls.example.com");
      expect(parsed.pathname).toBe(`/api/channels/phone/${tenant.publicKey}/tts`);
      const audio = await readSignedTtsAudio({
        publicKey: tenant.publicKey,
        nonce: parsed.searchParams.get("nonce") ?? "",
        exp: Number(parsed.searchParams.get("exp")),
        sig: parsed.searchParams.get("sig") ?? "",
      });
      expect(audio.ok).toBe(true);
      if (audio.ok) expect(Buffer.compare(audio.audio, AUDIO)).toBe(0);

      const tampered = await readSignedTtsAudio({
        publicKey: tenant.publicKey,
        nonce: "different-nonce-value",
        exp: Number(parsed.searchParams.get("exp")),
        sig: parsed.searchParams.get("sig") ?? "",
      });
      expect(tampered).toEqual({ ok: false, status: 401 });

      const other = await createTenant("EL Other", { subscriptionPlan: "premium" });
      const swapped = await readSignedTtsAudio({
        publicKey: other.publicKey,
        nonce: parsed.searchParams.get("nonce") ?? "",
        exp: Number(parsed.searchParams.get("exp")),
        sig: parsed.searchParams.get("sig") ?? "",
      });
      expect(swapped).toEqual({ ok: false, status: 401 });

      const nonce = parsed.searchParams.get("nonce") ?? "";
      const past = Date.now() - 1000;
      const expired = await readSignedTtsAudio({
        publicKey: tenant.publicKey,
        nonce,
        exp: past,
        sig: signTtsRequest({ publicKey: tenant.publicKey, nonce, exp: past }),
        now: Date.now(),
      });
      expect(expired).toEqual({ ok: false, status: 401 });
    } finally {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = previous;
    }
  });

  it("falls back to Twilio Say when ElevenLabs is missing, errors, or times out", async () => {
    const plain = await createTenant("Say Plain", { subscriptionPlan: "premium" });
    await configurePhone(plain.id);
    let calls = 0;
    const counting: HttpFetcher = async () => {
      calls += 1;
      return new Response(new Uint8Array(AUDIO), { status: 200 });
    };
    const plainCall = signedCall(plain.publicKey, "CA-say-plain");
    const said = await handlePhoneWebhook({
      ...plainCall,
      publicKey: plain.publicKey,
      rawBody: plainCall.body,
      fetcher: counting,
    });
    expect(said.body).toContain("<Say");
    expect(said.body).not.toContain("<Play>");
    expect(calls).toBe(0);

    const partial = await createTenant("Say Partial", { subscriptionPlan: "premium" });
    await configurePhone(partial.id, { elevenLabsApiKey: EL_KEY });
    const partialCall = signedCall(partial.publicKey, "CA-say-partial");
    const partialResult = await handlePhoneWebhook({
      ...partialCall,
      publicKey: partial.publicKey,
      rawBody: partialCall.body,
      fetcher: counting,
    });
    expect(partialResult.body).toContain("<Say");
    expect(calls).toBe(0);

    async function expectSay(label: string, fetcher: HttpFetcher) {
      const tenant = await createTenant(label, { subscriptionPlan: "premium" });
      await configurePhone(tenant.id, { elevenLabsApiKey: EL_KEY, elevenLabsVoiceId: VOICE_ID });
      const call = signedCall(tenant.publicKey, `CA-${label}`);
      const result = await handlePhoneWebhook({ ...call, publicKey: tenant.publicKey, rawBody: call.body, fetcher });
      expect(result.status).toBe(200);
      expect(result.body).toContain("<Say");
      expect(result.body).not.toContain("<Play>");
      expect(await basePrisma.channelEvent.count({ where: { tenantId: tenant.id, channel: "phone_tts" } })).toBe(0);
    }

    await expectSay("Say Error", async () => new Response("no", { status: 500 }));
    await expectSay("Say Throw", async () => {
      throw new Error("network down");
    });
    const previousTimeout = process.env.ELEVENLABS_CALL_TIMEOUT_MS;
    process.env.ELEVENLABS_CALL_TIMEOUT_MS = "40";
    try {
      await expectSay("Say Timeout", (_url, init) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const error = new Error("aborted");
            error.name = "AbortError";
            reject(error);
          });
        });
      });
    } finally {
      if (previousTimeout === undefined) delete process.env.ELEVENLABS_CALL_TIMEOUT_MS;
      else process.env.ELEVENLABS_CALL_TIMEOUT_MS = previousTimeout;
    }
  });

  it("escapes a playback URL inside TwiML", () => {
    const xml = twimlPlay("https://calls.example.com/tts?a=1&b=2");
    expect(xml).toContain("a=1&amp;b=2");
    expect(xml).toContain("<Gather");
  });
});

describe("dashboard connection test access", () => {
  const copy = connectionCopy(ro);

  it("rejects anonymous and non-premium callers before any provider call", async () => {
    const fetcher: HttpFetcher = async () => {
      throw new Error("should not call");
    };
    const anonymous = await runChannelConnectionTest({
      user: null,
      premium: true,
      channel: "whatsapp",
      body: { accessToken: ACCESS_TOKEN },
      copy,
      fetcher,
    });
    expect(anonymous.status).toBe(401);
    expect(JSON.stringify(anonymous.body)).not.toContain(ACCESS_TOKEN);

    const basic = await createTenant("Basic Plan", { subscriptionPlan: "business" });
    const gated = await runChannelConnectionTest({
      user: { id: "user-1", tenantId: basic.id },
      premium: false,
      channel: "phone",
      body: { authToken: AUTH_TOKEN },
      copy,
      fetcher,
    });
    expect(gated.status).toBe(403);
    expect(gated.body.code).toBe("plan_not_included");
  });

  it("tests saved or typed WhatsApp credentials and does not store the typed token", async () => {
    const tenant = await createTenant("WA Test", { subscriptionPlan: "premium" });
    await saveChannelConfig(tenant.id, "whatsapp", {
      fields: { phoneNumberId: "123456789012345", wabaId: "waba" },
      secrets: { accessToken: ACCESS_TOKEN, appSecret: "app-secret", verifyToken: "verify-token" },
      enabled: true,
    });
    const before = await basePrisma.integration.findFirst({ where: { tenantId: tenant.id, channel: "whatsapp" } });

    let auth = "";
    const saved = await runChannelConnectionTest({
      user: { id: "owner", tenantId: tenant.id },
      premium: true,
      channel: "whatsapp",
      body: { accessToken: "" },
      copy,
      fetcher: async (_url, init) => {
        auth = new Headers(init?.headers).get("authorization") ?? "";
        return new Response(JSON.stringify({ display_phone_number: "+40 722", verified_name: "Iris", token: ACCESS_TOKEN }), {
          status: 200,
        });
      },
    });
    expect(saved.status).toBe(200);
    expect(saved.body.ok).toBe(true);
    expect(saved.body.message).toContain("+40 722");
    expect(auth).toBe(`Bearer ${ACCESS_TOKEN}`);
    expect(JSON.stringify(saved.body)).not.toContain(ACCESS_TOKEN);

    auth = "";
    const typed = await runChannelConnectionTest({
      user: { id: "owner", tenantId: tenant.id },
      premium: true,
      channel: "whatsapp",
      body: { accessToken: "TYPED-TOKEN-NOT-SAVED" },
      copy,
      fetcher: async (_url, init) => {
        auth = new Headers(init?.headers).get("authorization") ?? "";
        return new Response(JSON.stringify({ error: { code: 190, message: "TYPED-TOKEN-NOT-SAVED" } }), { status: 401 });
      },
    });
    expect(typed.body.code).toBe("unauthorized");
    expect(typed.body.message.toLowerCase()).toContain("token");
    expect(JSON.stringify(typed.body)).not.toContain("TYPED-TOKEN-NOT-SAVED");
    expect(auth).toBe("Bearer TYPED-TOKEN-NOT-SAVED");

    const after = await basePrisma.integration.findFirst({ where: { tenantId: tenant.id, channel: "whatsapp" } });
    expect(after?.configJson).toBe(before?.configJson);
    expect((await readChannelSecrets(tenant.id, "whatsapp")).secrets.accessToken).toBe(ACCESS_TOKEN);
  });

  it("reports Twilio and ElevenLabs together and does not fail Twilio when ElevenLabs is blank", async () => {
    const tenant = await createTenant("Phone Test", { subscriptionPlan: "premium" });
    await configurePhone(tenant.id, { elevenLabsApiKey: EL_KEY, elevenLabsVoiceId: VOICE_ID });
    const urls: string[] = [];
    const both = await runChannelConnectionTest({
      user: { id: "owner", tenantId: tenant.id },
      premium: true,
      channel: "phone",
      body: {},
      copy,
      fetcher: async (url) => {
        urls.push(url);
        if (url.includes("elevenlabs")) return new Response(JSON.stringify({ name: "Rachel" }), { status: 200 });
        if (url.includes("IncomingPhoneNumbers")) {
          return new Response(JSON.stringify({ incoming_phone_numbers: [{ capabilities: { voice: true } }] }), { status: 200 });
        }
        return new Response(JSON.stringify({ friendly_name: "Desk", status: "active" }), { status: 200 });
      },
    });
    expect(both.body.ok).toBe(true);
    expect(both.body.message).toContain("Desk");
    expect(both.body.elevenLabs?.code).toBe("connected");
    expect(both.body.elevenLabs?.message).toContain("Rachel");
    expect(JSON.stringify(both.body)).not.toContain(EL_KEY);
    expect(JSON.stringify(both.body)).not.toContain(AUTH_TOKEN);
    expect(urls.some((url) => url.includes("api.twilio.com"))).toBe(true);
    expect(urls.some((url) => url.includes("api.elevenlabs.io"))).toBe(true);

    const blank = await runChannelConnectionTest({
      user: { id: "owner", tenantId: tenant.id },
      premium: true,
      channel: "phone",
      body: { elevenLabsApiKey: "", elevenLabsVoiceId: "", clearElevenLabsApiKey: true },
      copy,
      fetcher: async (url) => {
        expect(url).not.toContain("elevenlabs");
        if (url.includes("IncomingPhoneNumbers")) {
          return new Response(JSON.stringify({ incoming_phone_numbers: [{ capabilities: { voice: true } }] }), { status: 200 });
        }
        return new Response(JSON.stringify({ friendly_name: "Desk", status: "active" }), { status: 200 });
      },
    });
    expect(blank.body.ok).toBe(true);
    expect(blank.body.elevenLabs?.code).toBe("skipped");
    expect((await readChannelSecrets(tenant.id, "phone")).secrets.elevenLabsApiKey).toBe(EL_KEY);
  });
});
