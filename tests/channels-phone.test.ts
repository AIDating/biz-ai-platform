import { describe, expect, it } from "vitest";
import { basePrisma } from "@/lib/db";
import { saveChannelConfig } from "@/lib/channels/store";
import {
  handlePhoneWebhook,
  parseFormBody,
  parsePhoneTurn,
  twilioSignature,
  twimlReply,
  verifyTwilioSignature,
} from "@/lib/channels/phone";
import { createTenant } from "./helpers";

const AUTH_TOKEN = "twilio-auth-token";
const URL = "https://redline.test/api/channels/phone/pk_test123456";

async function configurePhone(tenantId: string, enabled = true) {
  await saveChannelConfig(tenantId, "phone", {
    fields: { accountSid: "AC-test", phoneNumber: "+40700000000" },
    secrets: { authToken: AUTH_TOKEN },
    enabled,
  });
}

function form(fields: Record<string, string>) {
  return new URLSearchParams(fields).toString();
}

describe("twilio voice signature", () => {
  it("matches Twilio's sorted parameter HMAC and rejects a changed value", () => {
    const params = { CallSid: "CA1", From: "+40711111111", SpeechResult: "Vreau o programare" };
    const signature = twilioSignature(URL, params, AUTH_TOKEN);
    expect(verifyTwilioSignature({ url: URL, params, signature, authToken: AUTH_TOKEN })).toBe(true);

    // Parameter order must not matter.
    const reordered = { SpeechResult: params.SpeechResult, From: params.From, CallSid: params.CallSid };
    expect(twilioSignature(URL, reordered, AUTH_TOKEN)).toBe(signature);

    expect(
      verifyTwilioSignature({ url: URL, params: { ...params, From: "+40799999999" }, signature, authToken: AUTH_TOKEN }),
    ).toBe(false);
    expect(verifyTwilioSignature({ url: URL, params, signature: null, authToken: AUTH_TOKEN })).toBe(false);
    expect(verifyTwilioSignature({ url: URL, params, signature, authToken: "other" })).toBe(false);
  });

  it("parses a spoken turn from the form body", () => {
    const params = parseFormBody(form({ CallSid: "CA1", From: "+40711111111", To: "+40700000000", SpeechResult: " Bună " }));
    expect(parsePhoneTurn(params)).toEqual({
      callSid: "CA1",
      from: "+40711111111",
      to: "+40700000000",
      speech: "Bună",
    });
    expect(parsePhoneTurn({ From: "+40711111111" })).toBeNull();
  });

  it("escapes the reply inside TwiML", () => {
    const xml = twimlReply('Avem loc & "rezervare" <acum>');
    expect(xml).toContain("&amp;");
    expect(xml).toContain("&quot;");
    expect(xml).toContain("&lt;acum&gt;");
    expect(xml).toContain('<Gather input="speech"');
    expect(xml.startsWith("<?xml")).toBe(true);
  });
});

describe("phone webhook", () => {
  it("answers with TwiML and records the call turn", async () => {
    const tenant = await createTenant("Phone Line", { subscriptionPlan: "premium" });
    await configurePhone(tenant.id);

    const body = form({
      CallSid: "CA-answer-1",
      From: "+40755555555",
      To: "+40700000000",
      SpeechResult: "Care este programul?",
    });
    const result = await handlePhoneWebhook({
      publicKey: tenant.publicKey,
      url: URL,
      rawBody: body,
      signature: twilioSignature(URL, parseFormBody(body), AUTH_TOKEN),
    });

    expect(result.status).toBe(200);
    expect(result.contentType).toContain("text/xml");
    expect(result.body).toContain("<Say");
    expect(result.body).toContain("<Gather");

    const events = await basePrisma.channelEvent.findMany({ where: { tenantId: tenant.id, channel: "phone" } });
    expect(events).toHaveLength(1);
    expect(events[0]?.externalId).toBe("CA-answer-1:1");
    expect(events[0]?.status).toBe("replied");
  });

  it("refuses a forged signature without touching the database", async () => {
    const tenant = await createTenant("Phone Forged", { subscriptionPlan: "premium" });
    await configurePhone(tenant.id);
    const body = form({ CallSid: "CA-forged", From: "+40755555555", SpeechResult: "Bună" });

    const result = await handlePhoneWebhook({
      publicKey: tenant.publicKey,
      url: URL,
      rawBody: body,
      signature: "bm90LWEtc2lnbmF0dXJl",
    });
    expect(result.status).toBe(401);
    expect(await basePrisma.channelEvent.count({ where: { tenantId: tenant.id } })).toBe(0);
  });

  it("hangs up politely when the channel is off or the plan is Business Store", async () => {
    const off = await createTenant("Phone Off", { subscriptionPlan: "premium" });
    await configurePhone(off.id, false);
    const body = form({ CallSid: "CA-off", From: "+40755555555", SpeechResult: "Bună" });
    const disabled = await handlePhoneWebhook({
      publicKey: off.publicKey,
      url: URL,
      rawBody: body,
      signature: twilioSignature(URL, parseFormBody(body), AUTH_TOKEN),
    });
    expect(disabled.status).toBe(403);
    expect(disabled.body).toContain("<Hangup");

    const basic = await createTenant("Phone Basic", { subscriptionPlan: "business" });
    await configurePhone(basic.id);
    const gated = await handlePhoneWebhook({
      publicKey: basic.publicKey,
      url: URL,
      rawBody: body,
      signature: twilioSignature(URL, parseFormBody(body), AUTH_TOKEN),
    });
    expect(gated.status).toBe(403);
    expect(gated.body).toContain("Premium Services");
  });
});
