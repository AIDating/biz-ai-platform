import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { basePrisma } from "@/lib/db";
import { readChannelSecrets, readChannelConfig, saveChannelConfig, disconnectChannel, setChannelEnabled } from "@/lib/channels/store";
import {
  handleWhatsAppWebhook,
  parseWhatsAppPayload,
  sendWhatsAppText,
  verifyWhatsAppChallenge,
  verifyWhatsAppSignature,
} from "@/lib/channels/whatsapp";
import { tenantDb } from "@/lib/tenant-db";
import { createTenant } from "./helpers";

const APP_SECRET = "test-app-secret";
const VERIFY_TOKEN = "verify-me-123";
const ACCESS_TOKEN = "EAAG-test-token";

function envelope(messages: { id: string; from: string; text: string }[], phoneNumberId = "1234567890") {
  return JSON.stringify({
    object: "whatsapp_business_account",
    entry: [
      {
        id: "waba-1",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: { display_phone_number: "40700000000", phone_number_id: phoneNumberId },
              messages: messages.map((message) => ({
                from: message.from,
                id: message.id,
                timestamp: "1766000000",
                type: "text",
                text: { body: message.text },
              })),
            },
          },
        ],
      },
    ],
  });
}

function sign(body: string, secret = APP_SECRET) {
  return `sha256=${createHmac("sha256", secret).update(body, "utf8").digest("hex")}`;
}

async function configureWhatsApp(tenantId: string, enabled = true) {
  await saveChannelConfig(tenantId, "whatsapp", {
    fields: { wabaId: "waba-1", phoneNumberId: "1234567890" },
    secrets: { accessToken: ACCESS_TOKEN, appSecret: APP_SECRET, verifyToken: VERIFY_TOKEN },
    enabled,
  });
}

describe("whatsapp webhook handshake", () => {
  it("echoes the challenge only for the stored verify token", () => {
    const ok = new URLSearchParams({
      "hub.mode": "subscribe",
      "hub.verify_token": VERIFY_TOKEN,
      "hub.challenge": "42",
    });
    expect(verifyWhatsAppChallenge(ok, VERIFY_TOKEN)).toBe("42");
    expect(verifyWhatsAppChallenge(ok, "other-token")).toBeNull();

    const wrongMode = new URLSearchParams({
      "hub.mode": "unsubscribe",
      "hub.verify_token": VERIFY_TOKEN,
      "hub.challenge": "42",
    });
    expect(verifyWhatsAppChallenge(wrongMode, VERIFY_TOKEN)).toBeNull();
  });
});

describe("whatsapp signature and parsing", () => {
  it("accepts a signature made with the app secret and rejects a tampered body", () => {
    const body = envelope([{ id: "wamid.1", from: "40711111111", text: "Bună" }]);
    expect(verifyWhatsAppSignature(body, sign(body), APP_SECRET)).toBe(true);
    expect(verifyWhatsAppSignature(body, sign(body, "other"), APP_SECRET)).toBe(false);
    expect(verifyWhatsAppSignature(`${body} `, sign(body), APP_SECRET)).toBe(false);
    expect(verifyWhatsAppSignature(body, null, APP_SECRET)).toBe(false);
  });

  it("reads text messages and ignores the rest", () => {
    const body = JSON.stringify({
      entry: [
        {
          changes: [
            {
              value: {
                metadata: { phone_number_id: "999" },
                messages: [
                  { from: "40711111111", id: "wamid.a", type: "text", text: { body: "  Salut  " } },
                  { from: "40711111111", id: "wamid.b", type: "image", image: { id: "x" } },
                  { from: "40711111111", type: "text", text: { body: "fără id" } },
                ],
                statuses: [{ id: "wamid.c", status: "delivered" }],
              },
            },
          ],
        },
      ],
    });
    const parsed = parseWhatsAppPayload(JSON.parse(body));
    expect(parsed.phoneNumberId).toBe("999");
    expect(parsed.messages).toEqual([{ id: "wamid.a", from: "40711111111", text: "Salut" }]);
    expect(parsed.ignored).toBe(2);
  });

  it("posts the reply with the tenant access token", async () => {
    let seen: { url: string; body: string; auth: string } | null = null;
    const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
      seen = {
        url: String(url),
        body: String(init?.body ?? ""),
        auth: String((init?.headers as Record<string, string> | undefined)?.Authorization ?? ""),
      };
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    const result = await sendWhatsAppText({
      phoneNumberId: "1234567890",
      accessToken: ACCESS_TOKEN,
      to: "40711111111",
      text: "Programul este 9–17.",
      fetcher,
    });
    expect(result).toEqual({ ok: true, status: 200 });
    expect(seen).not.toBeNull();
    expect(seen!.url).toContain("/1234567890/messages");
    expect(seen!.auth).toBe(`Bearer ${ACCESS_TOKEN}`);
    expect(JSON.parse(seen!.body).text.body).toBe("Programul este 9–17.");
  });
});

describe("channel credential storage", () => {
  it("encrypts secrets, keeps them on an empty update, and forgets them on disconnect", async () => {
    const tenant = await createTenant("Canal WhatsApp");
    await configureWhatsApp(tenant.id);

    const row = await basePrisma.integration.findFirst({ where: { tenantId: tenant.id, channel: "whatsapp" } });
    expect(row?.enabled).toBe(true);
    expect(row?.configJson).not.toContain(ACCESS_TOKEN);
    expect(row?.configJson).not.toContain(APP_SECRET);

    const view = await readChannelConfig(tenant.id, "whatsapp");
    expect(view.fields.phoneNumberId).toBe("1234567890");
    expect(view.secretHints.accessToken).toMatch(/^••••/);

    // Saving new fields with empty secret fields keeps the existing credentials.
    await saveChannelConfig(tenant.id, "whatsapp", {
      fields: { wabaId: "waba-2" },
      secrets: { accessToken: "", appSecret: "", verifyToken: "" },
      enabled: true,
    });
    const secrets = await readChannelSecrets(tenant.id, "whatsapp");
    expect(secrets.fields.wabaId).toBe("waba-2");
    expect(secrets.secrets.accessToken).toBe(ACCESS_TOKEN);

    await setChannelEnabled(tenant.id, "whatsapp", false);
    expect((await readChannelSecrets(tenant.id, "whatsapp")).enabled).toBe(false);

    await disconnectChannel(tenant.id, "whatsapp");
    const after = await readChannelSecrets(tenant.id, "whatsapp");
    expect(after.enabled).toBe(false);
    expect(after.secrets.accessToken).toBeUndefined();
  });
});

describe("whatsapp webhook end to end", () => {
  it("answers a message once and ignores the provider retry", async () => {
    const tenant = await createTenant("WhatsApp Booking", { subscriptionPlan: "premium" });
    await configureWhatsApp(tenant.id);

    const body = envelope([{ id: "wamid.once", from: "40722222222", text: "Care este programul?" }]);
    const sent: string[] = [];
    const fetcher = (async (_url: string | URL | Request, init?: RequestInit) => {
      sent.push(String(init?.body ?? ""));
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    const first = await handleWhatsAppWebhook({
      publicKey: tenant.publicKey,
      rawBody: body,
      signature: sign(body),
      fetcher,
    });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ received: 1, replied: 1, duplicates: 0 });
    expect(sent).toHaveLength(1);

    const retry = await handleWhatsAppWebhook({
      publicKey: tenant.publicKey,
      rawBody: body,
      signature: sign(body),
      fetcher,
    });
    expect(retry.body).toMatchObject({ received: 1, replied: 0, duplicates: 1 });
    expect(sent).toHaveLength(1);

    const messages = await tenantDb(tenant.id).message.findMany({ where: { role: "visitor" } });
    expect(messages).toHaveLength(1);
    const events = await basePrisma.channelEvent.findMany({ where: { tenantId: tenant.id, channel: "whatsapp" } });
    expect(events).toHaveLength(1);
    expect(events[0]?.status).toBe("replied");
  });

  it("refuses a bad signature, a disabled channel, and a businesses-only plan", async () => {
    const premium = await createTenant("WhatsApp Guard", { subscriptionPlan: "premium" });
    await configureWhatsApp(premium.id);
    const body = envelope([{ id: "wamid.guard", from: "40733333333", text: "Bună" }]);

    const bad = await handleWhatsAppWebhook({
      publicKey: premium.publicKey,
      rawBody: body,
      signature: "sha256=deadbeef",
    });
    expect(bad.status).toBe(401);

    await setChannelEnabled(premium.id, "whatsapp", false);
    const disabled = await handleWhatsAppWebhook({
      publicKey: premium.publicKey,
      rawBody: body,
      signature: sign(body),
    });
    expect(disabled.status).toBe(403);

    const basic = await createTenant("WhatsApp Basic", { subscriptionPlan: "business" });
    await configureWhatsApp(basic.id);
    const gated = await handleWhatsAppWebhook({
      publicKey: basic.publicKey,
      rawBody: body,
      signature: sign(body),
    });
    expect(gated.status).toBe(403);
    expect(gated.body.error).toBe("plan_not_included");
  });
});
