import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import { connectionCopy, describePhoneTest, describeWhatsAppTest } from "@/lib/channels/connection-messages";
import {
  resolvePhoneTestInput,
  resolveWhatsAppTestInput,
  testElevenLabsConnection,
  testPhoneConnection,
  testTwilioConnection,
  testWhatsAppConnection,
} from "@/lib/channels/connection-test";
import { fetchBounded, type HttpFetcher } from "@/lib/channels/fetch-bounded";
import { synthesizeElevenLabs } from "@/lib/channels/elevenlabs";
import { configuredSiteOrigin, publicSiteOrigin } from "@/lib/site-origin";
import { signTtsRequest, ttsPlaybackUrl, verifyTtsRequest } from "@/lib/channels/tts-sign";

const TOKEN = "SUPERSECRETTOKENVALUE";
const PHONE_ID = "123456789012345";
const ACCOUNT_SID = `AC${"0123456789abcdef".repeat(2)}`;
const AUTH_TOKEN = "twilio-auth-token-xyz";
const VOICE_ID = "21m00Tcm4TlvDq8ikWAM";
const EL_KEY = "el-api-key-sentinel-9999";

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function stallAfterHeaders(signal: AbortSignal | undefined): Promise<Response> {
  const stream = new ReadableStream({
    start(controller) {
      const fail = () => {
        controller.error(Object.assign(new Error("aborted"), { name: "AbortError" }));
      };
      if (signal?.aborted) fail();
      else signal?.addEventListener("abort", fail, { once: true });
    },
  });
  return Promise.resolve(new Response(stream, { status: 200, headers: { "content-type": "audio/mpeg" } }));
}

function hangForever(signal: AbortSignal | undefined): Promise<Response> {
  return new Promise((_resolve, reject) => {
    const abort = () => {
      const error = new Error("aborted");
      error.name = "AbortError";
      reject(error);
    };
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
  });
}

describe("site origin", () => {
  it("uses NEXT_PUBLIC_SITE_URL without a trailing slash", () => {
    expect(configuredSiteOrigin("https://calls.example.com/")).toBe("https://calls.example.com");
    expect(configuredSiteOrigin("https://calls.example.com///")).toBe("https://calls.example.com");
    expect(configuredSiteOrigin("  ")).toBeNull();
    expect(configuredSiteOrigin(undefined)).toBeNull();

    const previous = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = "https://prod.example.com/";
    try {
      expect(publicSiteOrigin("https://internal.local/api/channels/phone/pk_abc")).toBe("https://prod.example.com");
    } finally {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = previous;
    }
  });
});

describe("credential resolution", () => {
  const saved = {
    fields: { phoneNumberId: PHONE_ID, accountSid: ACCOUNT_SID, phoneNumber: "+40722123456", elevenLabsVoiceId: VOICE_ID },
    secrets: { accessToken: TOKEN, authToken: AUTH_TOKEN, elevenLabsApiKey: EL_KEY },
  };

  it("keeps saved secrets when the form leaves them blank and uses a typed secret", () => {
    expect(resolveWhatsAppTestInput(saved, { accessToken: "  " }).accessToken).toBe(TOKEN);
    expect(resolveWhatsAppTestInput(saved, { accessToken: "typed-token" }).accessToken).toBe("typed-token");
    expect(resolveWhatsAppTestInput(saved, { phoneNumberId: "" }).phoneNumberId).toBe("");
    expect(resolveWhatsAppTestInput(saved, {}).phoneNumberId).toBe(PHONE_ID);
  });

  it("clears ElevenLabs only when asked and treats an empty voice id as blank", () => {
    expect(resolvePhoneTestInput(saved, { elevenLabsApiKey: "" }).elevenLabsApiKey).toBe(EL_KEY);
    expect(resolvePhoneTestInput(saved, { elevenLabsApiKey: "", clearElevenLabsApiKey: true }).elevenLabsApiKey).toBe("");
    expect(resolvePhoneTestInput(saved, { elevenLabsApiKey: "new-key", clearElevenLabsApiKey: true }).elevenLabsApiKey).toBe(
      "new-key",
    );
    expect(resolvePhoneTestInput(saved, { elevenLabsVoiceId: "" }).elevenLabsVoiceId).toBe("");
    expect(resolvePhoneTestInput(saved, {}).elevenLabsVoiceId).toBe(VOICE_ID);
    expect(resolvePhoneTestInput(saved, { authToken: "" }).authToken).toBe(AUTH_TOKEN);
  });
});

describe("whatsapp connection test", () => {
  it("reads the verified number and name and never returns the token", async () => {
    const seen = { url: "", auth: "" };
    const fetcher: HttpFetcher = async (url, init) => {
      const headers = new Headers(init?.headers);
      seen.url = url;
      seen.auth = headers.get("authorization") ?? "";
      return jsonResponse(200, {
        display_phone_number: "+40 722 123 456",
        verified_name: "Salon Iris",
        access_token: TOKEN,
      });
    };
    const result = await testWhatsAppConnection({ phoneNumberId: PHONE_ID, accessToken: TOKEN, fetcher });
    expect(result.ok).toBe(true);
    expect(result.displayPhoneNumber).toBe("+40 722 123 456");
    expect(result.verifiedName).toBe("Salon Iris");
    expect(seen.url).toContain(`https://graph.facebook.com/v21.0/${PHONE_ID}?fields=display_phone_number,verified_name`);
    expect(seen.auth).toBe(`Bearer ${TOKEN}`);
    expect(JSON.stringify(result)).not.toContain(TOKEN);

    const echoed = await testWhatsAppConnection({
      phoneNumberId: PHONE_ID,
      accessToken: TOKEN,
      fetcher: async () => jsonResponse(200, { verified_name: TOKEN, display_phone_number: "+40722" }),
    });
    expect(echoed.verifiedName).toBe("");
    expect(JSON.stringify(echoed)).not.toContain(TOKEN);
  });

  it("reports missing, invalid, unauthorized, not found, and timeout without calling when it should not", async () => {
    let calls = 0;
    const fetcher: HttpFetcher = async () => {
      calls += 1;
      return jsonResponse(500, {});
    };
    expect((await testWhatsAppConnection({ phoneNumberId: "", accessToken: "", fetcher })).code).toBe("missing");
    expect((await testWhatsAppConnection({ phoneNumberId: "not-an-id", accessToken: TOKEN, fetcher })).code).toBe("invalid");
    expect(calls).toBe(0);

    expect(
      (await testWhatsAppConnection({
        phoneNumberId: PHONE_ID,
        accessToken: TOKEN,
        fetcher: async () => jsonResponse(401, { error: { message: TOKEN, code: 190 } }),
      })).code,
    ).toBe("unauthorized");
    expect(
      (await testWhatsAppConnection({
        phoneNumberId: PHONE_ID,
        accessToken: TOKEN,
        fetcher: async () => jsonResponse(404, { error: { message: "no such number" } }),
      })).code,
    ).toBe("not_found");
    const timedOut = await testWhatsAppConnection({
      phoneNumberId: PHONE_ID,
      accessToken: TOKEN,
      timeoutMs: 30,
      fetcher: (_url, init) => hangForever(init?.signal ?? undefined),
    });
    expect(timedOut.code).toBe("timeout");
    expect(JSON.stringify(timedOut)).not.toContain(TOKEN);
  });
});

describe("twilio and elevenlabs connection test", () => {
  it("connects the account, checks the number, and skips a blank ElevenLabs key", async () => {
    const fetcher: HttpFetcher = async (url, init) => {
      const headers = new Headers(init?.headers);
      expect(headers.get("authorization") ?? "").toContain("Basic ");
      expect(url).not.toContain(AUTH_TOKEN);
      if (url.endsWith(".json") && !url.includes("IncomingPhoneNumbers")) {
        return jsonResponse(200, { friendly_name: "Salon Iris", status: "active", auth_token: AUTH_TOKEN });
      }
      return jsonResponse(200, {
        incoming_phone_numbers: [{ phone_number: "+40722123456", capabilities: { voice: true } }],
      });
    };
    const result = await testPhoneConnection({
      accountSid: ACCOUNT_SID,
      authToken: AUTH_TOKEN,
      phoneNumber: "+40 722 123 456",
      fetcher,
    });
    expect(result.ok).toBe(true);
    expect(result.twilio.friendlyName).toBe("Salon Iris");
    expect(result.twilio.accountStatus).toBe("active");
    expect(result.twilio.phoneNumberStatus).toBe("voice");
    expect(result.twilio.phoneNumber).toBe("+40722123456");
    expect(result.elevenLabs.code).toBe("skipped");
    expect(result.elevenLabs.ok).toBe(true);
    expect(JSON.stringify(result)).not.toContain(AUTH_TOKEN);
  });

  it("keeps Twilio successful when ElevenLabs is unauthorized and reports number gaps", async () => {
    const fetcher: HttpFetcher = async (url) => {
      if (url.includes("elevenlabs")) return jsonResponse(401, { detail: EL_KEY });
      if (url.includes("IncomingPhoneNumbers")) return jsonResponse(200, { incoming_phone_numbers: [] });
      return jsonResponse(200, { friendly_name: "Desk", status: "active" });
    };
    const result = await testPhoneConnection({
      accountSid: ACCOUNT_SID,
      authToken: AUTH_TOKEN,
      phoneNumber: "+40722123456",
      elevenLabsApiKey: EL_KEY,
      elevenLabsVoiceId: VOICE_ID,
      fetcher,
    });
    expect(result.ok).toBe(true);
    expect(result.twilio.phoneNumberStatus).toBe("missing");
    expect(result.elevenLabs.code).toBe("unauthorized");
    expect(result.elevenLabs.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain(EL_KEY);
  });

  it("covers invalid, missing, unauthorized, not found, timeout, and a voice that is not voice-enabled", async () => {
    let calls = 0;
    const fetcher: HttpFetcher = async () => {
      calls += 1;
      return jsonResponse(500, {});
    };
    expect((await testTwilioConnection({ accountSid: "", authToken: "", fetcher })).code).toBe("missing");
    expect((await testTwilioConnection({ accountSid: "not-a-sid", authToken: AUTH_TOKEN, fetcher })).code).toBe("invalid");
    expect((await testElevenLabsConnection({ apiKey: EL_KEY, voiceId: "", fetcher })).code).toBe("incomplete");
    expect((await testElevenLabsConnection({ apiKey: "", voiceId: "", fetcher })).code).toBe("skipped");
    expect(calls).toBe(0);

    expect(
      (await testTwilioConnection({
        accountSid: ACCOUNT_SID,
        authToken: AUTH_TOKEN,
        fetcher: async () => jsonResponse(401, { message: AUTH_TOKEN }),
      })).code,
    ).toBe("unauthorized");
    expect(
      (await testTwilioConnection({
        accountSid: ACCOUNT_SID,
        authToken: AUTH_TOKEN,
        fetcher: async () => jsonResponse(404, {}),
      })).code,
    ).toBe("not_found");
    expect(
      (
        await testTwilioConnection({
          accountSid: ACCOUNT_SID,
          authToken: AUTH_TOKEN,
          timeoutMs: 20,
          fetcher: (_url, init) => hangForever(init?.signal ?? undefined),
        })
      ).code,
    ).toBe("timeout");

    const noVoice = await testTwilioConnection({
      accountSid: ACCOUNT_SID,
      authToken: AUTH_TOKEN,
      phoneNumber: "+40722123456",
      fetcher: async (url) => {
        if (url.includes("IncomingPhoneNumbers")) {
          return jsonResponse(200, { incoming_phone_numbers: [{ capabilities: { voice: false } }] });
        }
        return jsonResponse(200, { friendly_name: "Desk", status: "active" });
      },
    });
    expect(noVoice.ok).toBe(true);
    expect(noVoice.phoneNumberStatus).toBe("no_voice");

    let lookedUp = false;
    const local = await testTwilioConnection({
      accountSid: ACCOUNT_SID,
      authToken: AUTH_TOKEN,
      phoneNumber: "0722 123 456",
      fetcher: async (url) => {
        if (url.includes("IncomingPhoneNumbers")) lookedUp = true;
        return jsonResponse(200, { friendly_name: "Desk", status: "active" });
      },
    });
    expect(local.ok).toBe(true);
    expect(local.phoneNumberStatus).toBe("invalid");
    expect(lookedUp).toBe(false);

    const voice = await testElevenLabsConnection({
      apiKey: EL_KEY,
      voiceId: VOICE_ID,
      fetcher: async (url, init) => {
        expect(url).toBe(`https://api.elevenlabs.io/v1/voices/${VOICE_ID}`);
        expect(new Headers(init?.headers).get("xi-api-key")).toBe(EL_KEY);
        return jsonResponse(200, { name: "Rachel", key: EL_KEY });
      },
    });
    expect(voice).toMatchObject({ ok: true, code: "connected", voiceName: "Rachel" });
    expect(
      (await testElevenLabsConnection({
        apiKey: EL_KEY,
        voiceId: VOICE_ID,
        fetcher: async () => jsonResponse(404, {}),
      })).code,
    ).toBe("not_found");
    expect(
      (
        await testElevenLabsConnection({
          apiKey: EL_KEY,
          voiceId: VOICE_ID,
          timeoutMs: 20,
          fetcher: (_url, init) => hangForever(init?.signal ?? undefined),
        })
      ).code,
    ).toBe("timeout");
  });
});

describe("provider body timeout", () => {
  it("stops when headers arrive and the body never finishes", async () => {
    const started = Date.now();
    const result = await fetchBounded(
      (_url, init) => stallAfterHeaders(init?.signal ?? undefined),
      "https://api.elevenlabs.io/v1/text-to-speech/voice",
      { method: "POST" },
      40,
    );
    expect(result.timeout).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);

    const speech = await synthesizeElevenLabs({
      apiKey: EL_KEY,
      voiceId: VOICE_ID,
      text: "Hello from the desk",
      timeoutMs: 40,
      fetcher: (_url, init) => stallAfterHeaders(init?.signal ?? undefined),
    });
    expect(speech).toEqual({ ok: false, code: "timeout" });
  });
});

describe("connection messages", () => {
  it("writes an actionable sentence in Romanian and English without leftover placeholders", () => {
    const connected = {
      ok: true,
      code: "connected" as const,
      displayPhoneNumber: "+40722123456",
      verifiedName: "Salon Iris",
    };
    for (const dict of [ro, en]) {
      const copy = connectionCopy(dict);
      const sentence = describeWhatsAppTest(copy.whatsapp, connected);
      expect(sentence).toContain("+40722123456");
      expect(sentence).toContain("Salon Iris");
      expect(sentence).not.toMatch(/\{[a-z]+\}/);
      expect(describeWhatsAppTest(copy.whatsapp, { ...connected, ok: false, code: "unauthorized" })).toMatch(/token/i);
      const phone = describePhoneTest(copy, {
        ok: true,
        twilio: {
          ok: true,
          code: "connected",
          friendlyName: "Desk",
          accountStatus: "active",
          phoneNumber: "+40722123456",
          phoneNumberStatus: "voice",
        },
        elevenLabs: { ok: true, code: "skipped", voiceName: "" },
      });
      expect(phone.message).toContain("Desk");
      expect(phone.message).toContain("+40722123456");
      expect(phone.elevenLabsMessage.length).toBeGreaterThan(10);
      expect(`${phone.message} ${phone.elevenLabsMessage}`).not.toMatch(/\{[a-z]+\}/);
      expect(phone.elevenLabsMessage).not.toContain(EL_KEY);
    }
  });
});

describe("signed tts url", () => {
  const publicKey = "pk_saloniris";
  const nonce = "noncevalue1234567890abcd";
  const now = 1_700_000_000_000;

  it("accepts a fresh link and rejects expiry, tampering, and a swapped business", () => {
    const exp = now + 60_000;
    const sig = signTtsRequest({ publicKey, nonce, exp });
    expect(verifyTtsRequest({ publicKey, nonce, exp, sig, now })).toBe(true);
    expect(verifyTtsRequest({ publicKey, nonce, exp: now - 1, sig: signTtsRequest({ publicKey, nonce, exp: now - 1 }), now })).toBe(
      false,
    );
    const far = now + 60 * 60 * 1000;
    expect(verifyTtsRequest({ publicKey, nonce, exp: far, sig: signTtsRequest({ publicKey, nonce, exp: far }), now })).toBe(false);
    expect(verifyTtsRequest({ publicKey, nonce: `x${nonce.slice(1)}`, exp, sig, now })).toBe(false);
    expect(verifyTtsRequest({ publicKey: "pk_otherbiz", nonce, exp, sig, now })).toBe(false);
    expect(verifyTtsRequest({ publicKey, nonce, exp, sig: "", now })).toBe(false);

    const previous = process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    const url = ttsPlaybackUrl({ origin: "https://calls.example.com/", publicKey, nonce, exp });
    expect(url.startsWith(`https://calls.example.com/api/channels/phone/${publicKey}/tts?`)).toBe(true);
    expect(url).not.toContain(EL_KEY);
    expect(url).not.toContain("//api");
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previous;
  });
});
