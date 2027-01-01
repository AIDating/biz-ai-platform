import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ro } from "@/i18n/ro";
import type { HttpFetcher } from "@/lib/channels/fetch-bounded";
import { phoneSetupCopy } from "@/lib/channels/phone-setup-messages";
import {
  PHONE_SETUP_LIMIT,
  runConfigureTwilioWebhook,
  runListElevenLabsVoices,
  runListTwilioNumbers,
  type PhoneSetupUser,
} from "@/lib/channels/phone-setup-run";
import { readChannelSecrets, saveChannelConfig } from "@/lib/channels/store";
import { basePrisma } from "@/lib/db";
import { createTenant } from "./helpers";

const AUTH_TOKEN = "twilio-auth-token-xyz";
const TYPED_TOKEN = "typed-twilio-token-not-saved";
const EL_KEY = "el-api-key-sentinel-9999";
const TYPED_KEY = "typed-elevenlabs-key-not-saved";
const VOICE_ID = "21m00Tcm4TlvDq8ikWAM";
const ACCOUNT_SID = `AC${"0123456789abcdef".repeat(2)}`;
const PHONE_SID = `PN${"abcdef0123456789".repeat(2)}`;
const copy = phoneSetupCopy(ro);

function key() {
  return `setup-${randomBytes(8).toString("hex")}`;
}

function userOf(tenant: { id: string; publicKey: string }, id = "owner"): PhoneSetupUser {
  return { id, tenantId: tenant.id, publicKey: tenant.publicKey };
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

async function savePhone(
  tenantId: string,
  extra?: { elevenLabsApiKey?: string },
) {
  await saveChannelConfig(tenantId, "phone", {
    fields: { accountSid: ACCOUNT_SID, phoneNumber: "+40722123456" },
    secrets: {
      authToken: AUTH_TOKEN,
      ...(extra?.elevenLabsApiKey ? { elevenLabsApiKey: extra.elevenLabsApiKey } : {}),
    },
    enabled: true,
  });
}

describe("phone setup access", () => {
  it("rejects anonymous and non-premium callers before any provider call", async () => {
    const fetcher: HttpFetcher = async () => {
      throw new Error("should not call");
    };
    const anonymous = await runListTwilioNumbers({
      user: null,
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: { accountSid: ACCOUNT_SID, authToken: AUTH_TOKEN },
      copy,
      fetcher,
    });
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.code).toBe("unauthenticated");
    expect(JSON.stringify(anonymous.body)).not.toContain(AUTH_TOKEN);

    const basic = await createTenant("Setup Basic", { subscriptionPlan: "business" });
    const gated = await runConfigureTwilioWebhook({
      user: userOf(basic),
      premium: false,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: { accountSid: ACCOUNT_SID, authToken: AUTH_TOKEN, phoneNumberSid: PHONE_SID },
      copy,
      fetcher,
    });
    expect(gated.status).toBe(403);
    expect(gated.body.code).toBe("plan_not_included");
    expect(JSON.stringify(gated.body)).not.toContain(AUTH_TOKEN);

    const voices = await runListElevenLabsVoices({
      user: null,
      premium: false,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: { elevenLabsApiKey: EL_KEY },
      copy,
      fetcher,
    });
    expect(voices.status).toBe(401);
    expect(JSON.stringify(voices.body)).not.toContain(EL_KEY);
  });

  it("rate-limits number listing, webhook setup, and voice listing", async () => {
    const tenant = await createTenant("Setup Rate", { subscriptionPlan: "premium" });
    const user = userOf(tenant);
    let calls = 0;
    const fetcher: HttpFetcher = async () => {
      calls += 1;
      throw new Error(`should not call ${AUTH_TOKEN}`);
    };

    async function exhaust(
      run: (input: {
        user: PhoneSetupUser;
        premium: boolean;
        clientKey: string;
        origin: string;
        body: unknown;
        copy: typeof copy;
        fetcher: HttpFetcher;
      }) => Promise<{ status: number; retryAfterSec?: number; body: { code: string } }>,
      body: unknown,
      actionKey: string,
    ) {
      const clientKey = `${actionKey}-${key()}`;
      for (let i = 0; i < PHONE_SETUP_LIMIT; i += 1) {
        const result = await run({
          user,
          premium: true,
          clientKey,
          origin: "https://calls.example.com",
          body,
          copy,
          fetcher,
        });
        expect(result.status).not.toBe(429);
      }
      const blocked = await run({
        user,
        premium: true,
        clientKey,
        origin: "https://calls.example.com",
        body,
        copy,
        fetcher,
      });
      expect(blocked.status).toBe(429);
      expect(blocked.body.code).toBe("rate_limited");
      expect(blocked.retryAfterSec).toBeGreaterThan(0);
      expect(JSON.stringify(blocked.body)).not.toContain(AUTH_TOKEN);
      expect(JSON.stringify(blocked.body)).not.toContain(EL_KEY);
    }

    await exhaust(runListTwilioNumbers, { accountSid: `${ACCOUNT_SID}/../evil`, authToken: AUTH_TOKEN }, "numbers");
    await exhaust(
      runConfigureTwilioWebhook,
      { accountSid: ACCOUNT_SID, authToken: AUTH_TOKEN, phoneNumberSid: `${PHONE_SID}?x=1` },
      "webhook",
    );
    await exhaust(runListElevenLabsVoices, { elevenLabsApiKey: "", clearElevenLabsApiKey: true }, "voices");
    expect(calls).toBe(0);
  });
});

describe("twilio numbers for a tenant", () => {
  it("uses the saved token, ignores a client webhook, and does not store a typed token", async () => {
    const tenant = await createTenant("Setup Numbers", { subscriptionPlan: "premium" });
    await savePhone(tenant.id);
    const before = await basePrisma.integration.findFirst({ where: { tenantId: tenant.id, channel: "phone" } });
    const webhook = `https://calls.example.com/api/channels/phone/${tenant.publicKey}`;
    let auth = "";
    const listed = await runListTwilioNumbers({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com/ignored",
      body: { webhookUrl: "https://evil.example/steal", voiceUrl: "http://169.254.169.254/" },
      copy,
      fetcher: async (url, init) => {
        auth = new Headers(init?.headers).get("authorization") ?? "";
        expect(url).toBe(`https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT_SID}/IncomingPhoneNumbers.json?PageSize=50`);
        expect(url).not.toContain(AUTH_TOKEN);
        return json(200, {
          incoming_phone_numbers: [
            {
              sid: PHONE_SID,
              phone_number: "+40722123456",
              friendly_name: "Desk",
              voice_url: webhook,
              capabilities: { voice: true },
            },
          ],
        });
      },
    });
    expect(listed.status).toBe(200);
    expect(listed.body.ok).toBe(true);
    expect(listed.body.numbers[0]).toMatchObject({
      sid: PHONE_SID,
      phoneNumber: "+40722123456",
      friendlyName: "Desk",
      webhookStatus: "configured",
    });
    expect(auth).toBe(`Basic ${Buffer.from(`${ACCOUNT_SID}:${AUTH_TOKEN}`).toString("base64")}`);
    expect(JSON.stringify(listed.body)).not.toContain(AUTH_TOKEN);
    expect(JSON.stringify(listed.body)).not.toContain("evil.example");

    auth = "";
    const typed = await runListTwilioNumbers({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: { authToken: TYPED_TOKEN },
      copy,
      fetcher: async (_url, init) => {
        auth = new Headers(init?.headers).get("authorization") ?? "";
        return json(401, { message: TYPED_TOKEN });
      },
    });
    expect(typed.body.code).toBe("unauthorized");
    expect(auth).toBe(`Basic ${Buffer.from(`${ACCOUNT_SID}:${TYPED_TOKEN}`).toString("base64")}`);
    expect(JSON.stringify(typed.body)).not.toContain(TYPED_TOKEN);
    const after = await basePrisma.integration.findFirst({ where: { tenantId: tenant.id, channel: "phone" } });
    expect(after?.configJson).toBe(before?.configJson);
    expect((await readChannelSecrets(tenant.id, "phone")).secrets.authToken).toBe(AUTH_TOKEN);
  });

  it("rejects a bad account sid and a bad public key without calling Twilio", async () => {
    const tenant = await createTenant("Setup Reject", { subscriptionPlan: "premium" });
    let calls = 0;
    const fetcher: HttpFetcher = async () => {
      calls += 1;
      return json(500, { message: AUTH_TOKEN });
    };
    const badSid = await runListTwilioNumbers({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: { accountSid: `${ACCOUNT_SID}/IncomingPhoneNumbers.json`, authToken: AUTH_TOKEN },
      copy,
      fetcher,
    });
    expect(badSid.status).toBe(400);
    expect(badSid.body.code).toBe("invalid");
    expect(badSid.body.numbers).toEqual([]);

    const badKey = await runListTwilioNumbers({
      user: { id: "owner", tenantId: tenant.id, publicKey: "pk_bad/../admin" },
      premium: true,
      clientKey: key(),
      origin: "javascript:alert(1)",
      body: { accountSid: ACCOUNT_SID, authToken: AUTH_TOKEN },
      copy,
      fetcher,
    });
    expect(badKey.status).toBe(400);
    expect(calls).toBe(0);
    expect(JSON.stringify(badSid.body) + JSON.stringify(badKey.body)).not.toContain(AUTH_TOKEN);
  });
});

describe("twilio webhook auto-configuration", () => {
  it("sets the server webhook and ignores a client-supplied URL", async () => {
    const tenant = await createTenant("Setup Hook", { subscriptionPlan: "premium" });
    await savePhone(tenant.id);
    const before = await basePrisma.integration.findFirst({ where: { tenantId: tenant.id, channel: "phone" } });
    const webhook = `https://calls.example.com/api/channels/phone/${tenant.publicKey}`;
    let raw = "";
    const result = await runConfigureTwilioWebhook({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com/",
      body: {
        phoneNumberSid: PHONE_SID,
        webhookUrl: "https://evil.example/hook",
        voiceUrl: "http://169.254.169.254/latest",
      },
      copy,
      fetcher: async (url, init) => {
        expect(url).toBe(
          `https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT_SID}/IncomingPhoneNumbers/${PHONE_SID}.json`,
        );
        expect(new Headers(init?.headers).get("authorization")).toContain("Basic ");
        raw = String(init?.body ?? "");
        return json(200, {
          phone_number: "+40722123456",
          friendly_name: "Desk",
          voice_url: webhook,
          voice_method: "POST",
        });
      },
    });
    const params = new URLSearchParams(raw);
    expect(params.get("VoiceUrl")).toBe(webhook);
    expect(params.get("VoiceMethod")).toBe("POST");
    expect(raw).not.toContain("evil.example");
    expect(result.status).toBe(200);
    expect(result.body.ok).toBe(true);
    expect(result.body.code).toBe("configured");
    expect(result.body.message).toContain("+40722123456");
    expect(JSON.stringify(result.body)).not.toContain(AUTH_TOKEN);
    const after = await basePrisma.integration.findFirst({ where: { tenantId: tenant.id, channel: "phone" } });
    expect(after?.configJson).toBe(before?.configJson);
  });

  it("rejects a bad phone sid or account sid, and reports timeout and Twilio errors", async () => {
    const tenant = await createTenant("Setup Hook Guard", { subscriptionPlan: "premium" });
    await savePhone(tenant.id);
    let calls = 0;
    const fetcher: HttpFetcher = async () => {
      calls += 1;
      return json(500, { message: AUTH_TOKEN });
    };
    const badSid = await runConfigureTwilioWebhook({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: { phoneNumberSid: `${PHONE_SID}/../evil`, accountSid: ACCOUNT_SID },
      copy,
      fetcher,
    });
    expect(badSid.status).toBe(400);
    expect(badSid.body.code).toBe("invalid");

    const badAccount = await runConfigureTwilioWebhook({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: { phoneNumberSid: PHONE_SID, accountSid: "AC-not-a-real-sid" },
      copy,
      fetcher,
    });
    expect(badAccount.status).toBe(400);
    expect(badAccount.body.code).toBe("invalid");
    expect(calls).toBe(0);

    const errored = await runConfigureTwilioWebhook({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: { phoneNumberSid: PHONE_SID },
      copy,
      fetcher: async () => json(500, { message: AUTH_TOKEN }),
    });
    expect(errored.status).toBe(200);
    expect(errored.body.code).toBe("error");
    expect(JSON.stringify(errored.body)).not.toContain(AUTH_TOKEN);

    const missing = await runConfigureTwilioWebhook({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: { phoneNumberSid: PHONE_SID },
      copy,
      fetcher: async () => json(404, { message: AUTH_TOKEN }),
    });
    expect(missing.body.code).toBe("not_found");

    const timedOut = await runConfigureTwilioWebhook({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: { phoneNumberSid: PHONE_SID },
      copy,
      timeoutMs: 30,
      fetcher: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const error = new Error("aborted");
            error.name = "AbortError";
            reject(error);
          });
        }),
    });
    expect(timedOut.body.code).toBe("timeout");
    expect(JSON.stringify(timedOut.body)).not.toContain(AUTH_TOKEN);
  });
});

describe("elevenlabs voices for a tenant", () => {
  it("uses the saved key or a typed key and does not store the typed key", async () => {
    const tenant = await createTenant("Setup Voices", { subscriptionPlan: "premium" });
    await savePhone(tenant.id, { elevenLabsApiKey: EL_KEY });
    const before = await basePrisma.integration.findFirst({ where: { tenantId: tenant.id, channel: "phone" } });
    let header = "";
    const saved = await runListElevenLabsVoices({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: {},
      copy,
      fetcher: async (url, init) => {
        header = new Headers(init?.headers).get("xi-api-key") ?? "";
        expect(url).toBe("https://api.elevenlabs.io/v1/voices");
        return json(200, {
          voices: [{ voice_id: VOICE_ID, name: `Rachel ${EL_KEY}`, category: "premade", labels: { accent: "american" } }],
        });
      },
    });
    expect(saved.status).toBe(200);
    expect(saved.body.ok).toBe(true);
    expect(saved.body.voices[0]).toEqual({ voiceId: VOICE_ID, name: VOICE_ID, detail: "premade · american" });
    expect(header).toBe(EL_KEY);
    expect(JSON.stringify(saved.body)).not.toContain(EL_KEY);

    header = "";
    const typed = await runListElevenLabsVoices({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: { elevenLabsApiKey: TYPED_KEY },
      copy,
      fetcher: async (_url, init) => {
        header = new Headers(init?.headers).get("xi-api-key") ?? "";
        return json(401, { detail: TYPED_KEY });
      },
    });
    expect(typed.body.code).toBe("unauthorized");
    expect(header).toBe(TYPED_KEY);
    expect(JSON.stringify(typed.body)).not.toContain(TYPED_KEY);
    const after = await basePrisma.integration.findFirst({ where: { tenantId: tenant.id, channel: "phone" } });
    expect(after?.configJson).toBe(before?.configJson);
    expect((await readChannelSecrets(tenant.id, "phone")).secrets.elevenLabsApiKey).toBe(EL_KEY);
  });

  it("reports an invalid key, a timeout, and a cleared key without calling ElevenLabs", async () => {
    const tenant = await createTenant("Setup Voice Guard", { subscriptionPlan: "premium" });
    await savePhone(tenant.id, { elevenLabsApiKey: EL_KEY });
    const invalid = await runListElevenLabsVoices({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: { elevenLabsApiKey: TYPED_KEY },
      copy,
      fetcher: async () => json(401, { detail: TYPED_KEY }),
    });
    expect(invalid.status).toBe(200);
    expect(invalid.body.code).toBe("unauthorized");
    expect(JSON.stringify(invalid.body)).not.toContain(TYPED_KEY);

    const timedOut = await runListElevenLabsVoices({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: {},
      copy,
      timeoutMs: 30,
      fetcher: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const error = new Error(`aborted ${EL_KEY}`);
            error.name = "AbortError";
            reject(error);
          });
        }),
    });
    expect(timedOut.body.code).toBe("timeout");
    expect(JSON.stringify(timedOut.body)).not.toContain(EL_KEY);

    let calls = 0;
    const cleared = await runListElevenLabsVoices({
      user: userOf(tenant),
      premium: true,
      clientKey: key(),
      origin: "https://calls.example.com",
      body: { elevenLabsApiKey: "", clearElevenLabsApiKey: true },
      copy,
      fetcher: async () => {
        calls += 1;
        return json(200, { voices: [] });
      },
    });
    expect(cleared.body.code).toBe("missing");
    expect(calls).toBe(0);
    expect((await readChannelSecrets(tenant.id, "phone")).secrets.elevenLabsApiKey).toBe(EL_KEY);
  });
});
