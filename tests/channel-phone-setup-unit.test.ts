import { describe, expect, it, vi } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import type { HttpFetcher } from "@/lib/channels/fetch-bounded";
import { phoneSetupCopy } from "@/lib/channels/phone-setup-messages";
import {
  configureTwilioVoiceWebhook,
  listElevenLabsVoices,
  listTwilioNumbers,
  tenantPhoneWebhookUrl,
} from "@/lib/channels/phone-setup";
import { ELEVENLABS_API_KEYS_URL, META_APPS_URL, TWILIO_CONSOLE_URL } from "@/lib/channels/provider-links";

const ACCOUNT_SID = `AC${"0123456789abcdef".repeat(2)}`;
const PHONE_SID = `PN${"abcdef0123456789".repeat(2)}`;
const AUTH_TOKEN = "twilio-auth-token-xyz";
const EL_KEY = "el-api-key-sentinel-9999";
const VOICE_ID = "21m00Tcm4TlvDq8ikWAM";
const WEBHOOK = "https://calls.example.com/api/channels/phone/pk_saloniris";
const FOREIGN_WEBHOOK = "https://hooks.example/private-token-sentinel";

function jsonResponse(status: number, body: unknown, headers?: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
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
  return Promise.resolve(new Response(stream, { status: 200, headers: { "content-type": "application/json" } }));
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

describe("provider account links", () => {
  it("points WhatsApp, Twilio, and ElevenLabs at the key pages", () => {
    expect(META_APPS_URL).toBe("https://developers.facebook.com/apps/");
    expect(TWILIO_CONSOLE_URL).toBe("https://console.twilio.com/");
    expect(ELEVENLABS_API_KEYS_URL).toBe("https://elevenlabs.io/app/settings/api-keys");
    expect(ro.channels.connect.openKeys).toBe("Creează cont / Deschide cheile");
    expect(en.channels.connect.openKeys).toBe("Create account / Open keys");
    expect(ro.phoneAi.easy.loadNumbers).toBe("Încarcă numerele din Twilio");
    expect(en.phoneAi.easy.loadNumbers).toBe("Load Twilio numbers");
    expect(ro.phoneAi.easy.configureWebhook).toBe("Configurează automat webhook-ul");
    expect(en.phoneAi.easy.configureWebhook).toBe("Auto-configure webhook");
    expect(ro.phoneAi.elevenLabs.loadVoices).toBe("Încarcă vocile");
    expect(en.phoneAi.elevenLabs.loadVoices).toBe("Load voices");
  });
});

describe("tenant phone webhook url", () => {
  it("uses the site origin and the tenant path, never a caller-supplied path", () => {
    expect(tenantPhoneWebhookUrl("https://calls.example.com/", "pk_saloniris")).toBe(WEBHOOK);
    expect(tenantPhoneWebhookUrl("https://calls.example.com/ignored?x=1", "pk_saloniris")).toBe(WEBHOOK);
    expect(tenantPhoneWebhookUrl("http://127.0.0.1:43123", "pk_saloniris")).toBe(
      "http://127.0.0.1:43123/api/channels/phone/pk_saloniris",
    );
    expect(tenantPhoneWebhookUrl("https://user:pass@calls.example.com", "pk_saloniris")).toBeNull();
    expect(tenantPhoneWebhookUrl("javascript:alert(1)", "pk_saloniris")).toBeNull();
    expect(tenantPhoneWebhookUrl("https://calls.example.com", "pk_bad/../admin")).toBeNull();
    expect(tenantPhoneWebhookUrl("not a url", "pk_saloniris")).toBeNull();
  });
});

describe("twilio number list", () => {
  it("lists numbers with webhook status and drops secrets, bad sids, and the next page", async () => {
    const urls: string[] = [];
    const fetcher: HttpFetcher = async (url, init) => {
      urls.push(url);
      expect(init?.method).toBe("GET");
      expect(init?.redirect).toBe("manual");
      expect(new Headers(init?.headers).get("authorization")).toBe(
        `Basic ${Buffer.from(`${ACCOUNT_SID}:${AUTH_TOKEN}`).toString("base64")}`,
      );
      expect(url).not.toContain(AUTH_TOKEN);
      return jsonResponse(200, {
        next_page_uri: "/2010-04-01/Accounts/AC-other/IncomingPhoneNumbers.json?Page=1",
        incoming_phone_numbers: [
          {
            sid: PHONE_SID,
            phone_number: "+40722123456",
            friendly_name: `Desk ${AUTH_TOKEN}`,
            voice_url: WEBHOOK,
            capabilities: { voice: true },
          },
          {
            sid: `PN${"1234567890abcdef".repeat(2)}`,
            phone_number: "+40723000000",
            friendly_name: "Other",
            voice_url: FOREIGN_WEBHOOK,
            capabilities: { voice: false },
          },
          {
            sid: `PN${"fedcba9876543210".repeat(2)}`,
            phone_number: "+40724000000",
            friendly_name: "Quiet",
            voice_url: "",
            capabilities: { voice: true },
          },
          { sid: "not-a-sid", phone_number: "+40725000000", friendly_name: "Skip" },
          { sid: PHONE_SID, phone_number: "+40722123456", friendly_name: "Duplicate" },
        ],
      });
    };
    const result = await listTwilioNumbers({
      accountSid: ACCOUNT_SID,
      authToken: AUTH_TOKEN,
      webhookUrl: WEBHOOK,
      fetcher,
    });
    expect(urls).toEqual([
      `https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT_SID}/IncomingPhoneNumbers.json?PageSize=50`,
    ]);
    expect(result.ok).toBe(true);
    expect(result.numbers.map((item) => item.webhookStatus)).toEqual(["configured", "other", "missing"]);
    expect(result.numbers[0]?.friendlyName).toBe("");
    expect(result.numbers[1]).toMatchObject({ phoneNumber: "+40723000000", friendlyName: "Other", voiceEnabled: false });
    expect(result.numbers[2]?.voiceEnabled).toBe(true);
    const json = JSON.stringify(result);
    expect(json).not.toContain(AUTH_TOKEN);
    expect(json).not.toContain(FOREIGN_WEBHOOK);
    expect(json).not.toContain("next_page_uri");
  });

  it("rejects a bad account sid, reports Twilio errors, and times out while the body is still open", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    let calls = 0;
    const fetcher: HttpFetcher = async () => {
      calls += 1;
      return jsonResponse(500, { message: AUTH_TOKEN });
    };
    expect((await listTwilioNumbers({ accountSid: "", authToken: "", webhookUrl: WEBHOOK, fetcher })).code).toBe("missing");
    expect(
      (await listTwilioNumbers({ accountSid: `${ACCOUNT_SID}/../evil`, authToken: AUTH_TOKEN, webhookUrl: WEBHOOK, fetcher }))
        .code,
    ).toBe("invalid");
    expect(
      (await listTwilioNumbers({ accountSid: `AC${"0".repeat(31)}/`, authToken: AUTH_TOKEN, webhookUrl: WEBHOOK, fetcher }))
        .code,
    ).toBe("invalid");
    expect(calls).toBe(0);

    const unauthorized = await listTwilioNumbers({
      accountSid: ACCOUNT_SID,
      authToken: AUTH_TOKEN,
      webhookUrl: WEBHOOK,
      fetcher: async () => jsonResponse(401, { message: AUTH_TOKEN, code: 20003 }),
    });
    expect(unauthorized.code).toBe("unauthorized");
    expect(JSON.stringify(unauthorized)).not.toContain(AUTH_TOKEN);

    const failed = await listTwilioNumbers({
      accountSid: ACCOUNT_SID,
      authToken: AUTH_TOKEN,
      webhookUrl: WEBHOOK,
      fetcher: async () => {
        throw new Error(`network ${AUTH_TOKEN}`);
      },
    });
    expect(failed.code).toBe("error");
    expect(JSON.stringify(failed)).not.toContain(AUTH_TOKEN);

    const redirected = await listTwilioNumbers({
      accountSid: ACCOUNT_SID,
      authToken: AUTH_TOKEN,
      webhookUrl: WEBHOOK,
      fetcher: async () => jsonResponse(302, {}, { location: "http://169.254.169.254/latest" }),
    });
    expect(redirected.code).toBe("error");
    expect(JSON.stringify(redirected)).not.toContain("169.254.169.254");

    const started = Date.now();
    const timedOut = await listTwilioNumbers({
      accountSid: ACCOUNT_SID,
      authToken: AUTH_TOKEN,
      webhookUrl: WEBHOOK,
      timeoutMs: 40,
      fetcher: (_url, init) => stallAfterHeaders(init?.signal ?? undefined),
    });
    expect(timedOut.code).toBe("timeout");
    expect(Date.now() - started).toBeLessThan(1000);
    expect(
      (
        await listTwilioNumbers({
          accountSid: ACCOUNT_SID,
          authToken: AUTH_TOKEN,
          webhookUrl: WEBHOOK,
          timeoutMs: 30,
          fetcher: (_url, init) => hangForever(init?.signal ?? undefined),
        })
      ).code,
    ).toBe("timeout");
    expect(errorSpy.mock.calls.flat().join(" ")).not.toContain(AUTH_TOKEN);
    expect(logSpy.mock.calls.flat().join(" ")).not.toContain(AUTH_TOKEN);
    errorSpy.mockRestore();
    logSpy.mockRestore();
  });
});

describe("twilio voice webhook", () => {
  it("posts only the server webhook and VoiceMethod POST", async () => {
    let raw = "";
    let url = "";
    const fetcher: HttpFetcher = async (target, init) => {
      url = target;
      raw = String(init?.body ?? "");
      expect(init?.method).toBe("POST");
      expect(init?.redirect).toBe("manual");
      expect(target).not.toContain(AUTH_TOKEN);
      return jsonResponse(200, {
        sid: PHONE_SID,
        phone_number: "+40722123456",
        friendly_name: `Desk ${AUTH_TOKEN}`,
        voice_url: WEBHOOK,
        voice_method: "POST",
        auth_token: AUTH_TOKEN,
      });
    };
    const result = await configureTwilioVoiceWebhook({
      accountSid: ACCOUNT_SID,
      authToken: AUTH_TOKEN,
      phoneNumberSid: PHONE_SID,
      webhookUrl: WEBHOOK,
      fetcher,
    });
    expect(url).toBe(`https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT_SID}/IncomingPhoneNumbers/${PHONE_SID}.json`);
    const params = new URLSearchParams(raw);
    expect(params.get("VoiceUrl")).toBe(WEBHOOK);
    expect(params.get("VoiceMethod")).toBe("POST");
    expect([...params.keys()].sort()).toEqual(["VoiceMethod", "VoiceUrl"]);
    expect(result).toMatchObject({ ok: true, code: "configured", phoneNumber: "+40722123456", friendlyName: "" });
    expect(JSON.stringify(result)).not.toContain(AUTH_TOKEN);
  });

  it("rejects unsafe sids and urls before calling Twilio", async () => {
    let calls = 0;
    const fetcher: HttpFetcher = async () => {
      calls += 1;
      return jsonResponse(500, { message: AUTH_TOKEN });
    };
    const cases = [
      { accountSid: `${ACCOUNT_SID}/../Accounts/ACother`, phoneNumberSid: PHONE_SID, webhookUrl: WEBHOOK },
      { accountSid: ACCOUNT_SID, phoneNumberSid: `${PHONE_SID}/evil`, webhookUrl: WEBHOOK },
      { accountSid: ACCOUNT_SID, phoneNumberSid: `../${PHONE_SID}`, webhookUrl: WEBHOOK },
      { accountSid: ACCOUNT_SID, phoneNumberSid: PHONE_SID, webhookUrl: "https://evil.example/hook" },
      { accountSid: ACCOUNT_SID, phoneNumberSid: PHONE_SID, webhookUrl: "https://user:pass@calls.example.com/api/channels/phone/pk_saloniris" },
      { accountSid: "", phoneNumberSid: "", webhookUrl: WEBHOOK },
    ];
    for (const input of cases) {
      const result = await configureTwilioVoiceWebhook({ ...input, authToken: AUTH_TOKEN, fetcher });
      expect(result.ok).toBe(false);
      expect(["invalid", "missing"]).toContain(result.code);
      expect(JSON.stringify(result)).not.toContain(AUTH_TOKEN);
    }
    expect(calls).toBe(0);
  });

  it("reports Twilio errors, a mismatched webhook, and a stalled body", async () => {
    expect(
      (
        await configureTwilioVoiceWebhook({
          accountSid: ACCOUNT_SID,
          authToken: AUTH_TOKEN,
          phoneNumberSid: PHONE_SID,
          webhookUrl: WEBHOOK,
          fetcher: async () => jsonResponse(401, { message: AUTH_TOKEN }),
        })
      ).code,
    ).toBe("unauthorized");
    expect(
      (
        await configureTwilioVoiceWebhook({
          accountSid: ACCOUNT_SID,
          authToken: AUTH_TOKEN,
          phoneNumberSid: PHONE_SID,
          webhookUrl: WEBHOOK,
          fetcher: async () => jsonResponse(404, { message: AUTH_TOKEN }),
        })
      ).code,
    ).toBe("not_found");
    expect(
      (
        await configureTwilioVoiceWebhook({
          accountSid: ACCOUNT_SID,
          authToken: AUTH_TOKEN,
          phoneNumberSid: PHONE_SID,
          webhookUrl: WEBHOOK,
          fetcher: async () => jsonResponse(500, { message: AUTH_TOKEN }),
        })
      ).code,
    ).toBe("error");
    const mismatch = await configureTwilioVoiceWebhook({
      accountSid: ACCOUNT_SID,
      authToken: AUTH_TOKEN,
      phoneNumberSid: PHONE_SID,
      webhookUrl: WEBHOOK,
      fetcher: async () => jsonResponse(200, { phone_number: "+40722123456", voice_url: FOREIGN_WEBHOOK, voice_method: "POST" }),
    });
    expect(mismatch.code).toBe("error");
    expect(JSON.stringify(mismatch)).not.toContain(FOREIGN_WEBHOOK);
    expect(JSON.stringify(mismatch)).not.toContain(AUTH_TOKEN);

    const started = Date.now();
    const timedOut = await configureTwilioVoiceWebhook({
      accountSid: ACCOUNT_SID,
      authToken: AUTH_TOKEN,
      phoneNumberSid: PHONE_SID,
      webhookUrl: WEBHOOK,
      timeoutMs: 40,
      fetcher: (_url, init) => stallAfterHeaders(init?.signal ?? undefined),
    });
    expect(timedOut.code).toBe("timeout");
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("elevenlabs voice list", () => {
  it("lists name, category, and labels and never returns the key", async () => {
    const fetcher: HttpFetcher = async (url, init) => {
      expect(url).toBe("https://api.elevenlabs.io/v1/voices");
      expect(url).not.toContain(EL_KEY);
      expect(init?.redirect).toBe("manual");
      expect(new Headers(init?.headers).get("xi-api-key")).toBe(EL_KEY);
      return jsonResponse(200, {
        voices: [
          {
            voice_id: VOICE_ID,
            name: "Rachel",
            category: "premade",
            labels: { accent: "american", gender: "female", api_key: EL_KEY },
          },
          { voice_id: "bad id", name: "Skip" },
          { voice_id: VOICE_ID, name: "Duplicate" },
        ],
      });
    };
    const result = await listElevenLabsVoices({ apiKey: EL_KEY, fetcher });
    expect(result.ok).toBe(true);
    expect(result.voices).toEqual([
      { voiceId: VOICE_ID, name: "Rachel", detail: "premade · american · female" },
    ]);
    expect(JSON.stringify(result)).not.toContain(EL_KEY);
  });

  it("reports an invalid key, a Twilio-style error, and a timeout that covers the body", async () => {
    let calls = 0;
    const fetcher: HttpFetcher = async () => {
      calls += 1;
      return jsonResponse(500, { detail: EL_KEY });
    };
    expect((await listElevenLabsVoices({ apiKey: "  ", fetcher })).code).toBe("missing");
    expect(calls).toBe(0);

    const unauthorized = await listElevenLabsVoices({
      apiKey: EL_KEY,
      fetcher: async () => jsonResponse(401, { detail: { message: EL_KEY } }),
    });
    expect(unauthorized.code).toBe("unauthorized");
    expect(JSON.stringify(unauthorized)).not.toContain(EL_KEY);

    const failed = await listElevenLabsVoices({
      apiKey: EL_KEY,
      fetcher: async () => {
        throw new Error(`down ${EL_KEY}`);
      },
    });
    expect(failed.code).toBe("error");
    expect(JSON.stringify(failed)).not.toContain(EL_KEY);

    const started = Date.now();
    const timedOut = await listElevenLabsVoices({
      apiKey: EL_KEY,
      timeoutMs: 40,
      fetcher: (_url, init) => stallAfterHeaders(init?.signal ?? undefined),
    });
    expect(timedOut.code).toBe("timeout");
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("phone setup copy", () => {
  it("writes Romanian and English sentences without leftover placeholders or secrets", () => {
    for (const dict of [ro, en]) {
      const copy = phoneSetupCopy(dict);
      const sentences = [
        copy.easy.numbersLoaded.replace("{count}", "2"),
        copy.easy.numbersEmpty,
        copy.easy.numbersUnauthorized,
        copy.easy.webhookDone.replace("{number}", "+40722123456"),
        copy.easy.webhookInvalid,
        copy.voices.voicesLoaded.replace("{count}", "3"),
        copy.voices.voicesUnauthorized,
        copy.access.rateLimited,
        copy.access.plan,
        copy.access.unauthenticated,
      ];
      for (const sentence of sentences) {
        expect(sentence.length).toBeGreaterThan(8);
        expect(sentence).not.toMatch(/\{[a-z]+\}/);
        expect(sentence).not.toContain(AUTH_TOKEN);
        expect(sentence).not.toContain(EL_KEY);
      }
    }
  });
});
