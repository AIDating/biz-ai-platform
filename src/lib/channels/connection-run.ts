import { z } from "zod";
import {
  describePhoneTest,
  describeWhatsAppTest,
  type ConnectionCopy,
} from "@/lib/channels/connection-messages";
import {
  resolvePhoneTestInput,
  resolveWhatsAppTestInput,
  testPhoneConnection,
  testWhatsAppConnection,
  type PhoneTestResult,
  type WhatsAppTestResult,
} from "@/lib/channels/connection-test";
import type { HttpFetcher } from "@/lib/channels/fetch-bounded";
import { readChannelSecrets } from "@/lib/channels/store";

const whatsAppBodySchema = z.object({
  phoneNumberId: z.string().max(80).optional(),
  accessToken: z.string().max(1000).optional(),
});

const phoneBodySchema = z.object({
  accountSid: z.string().max(80).optional(),
  authToken: z.string().max(200).optional(),
  phoneNumber: z.string().max(40).optional(),
  elevenLabsApiKey: z.string().max(400).optional(),
  elevenLabsVoiceId: z.string().max(80).optional(),
  clearElevenLabsApiKey: z.boolean().optional(),
});

export type ChannelTestActor = { id: string; tenantId: string } | null;

export type ConnectionTestResponse = {
  ok: boolean;
  code: string;
  message: string;
  elevenLabs?: { ok: boolean; code: string; message: string };
};

function whatsAppResponse(copy: ConnectionCopy, result: WhatsAppTestResult): ConnectionTestResponse {
  return { ok: result.ok, code: result.code, message: describeWhatsAppTest(copy.whatsapp, result) };
}

function phoneResponse(copy: ConnectionCopy, result: PhoneTestResult): ConnectionTestResponse {
  const described = describePhoneTest(copy, result);
  return {
    ok: result.ok,
    code: result.twilio.code,
    message: described.message,
    elevenLabs: {
      ok: result.elevenLabs.ok,
      code: result.elevenLabs.code,
      message: described.elevenLabsMessage,
    },
  };
}

/**
 * Authenticated, tenant-scoped connection test.
 * Uses saved encrypted credentials when a secret field is left blank, or the
 * unsaved form value when the owner typed one. The response never includes secrets.
 */
export async function runChannelConnectionTest(input: {
  user: ChannelTestActor;
  premium: boolean;
  channel: string;
  body: unknown;
  copy: ConnectionCopy;
  fetcher?: HttpFetcher;
  timeoutMs?: number;
}): Promise<{ status: number; body: ConnectionTestResponse }> {
  if (!input.user?.tenantId) {
    return {
      status: 401,
      body: { ok: false, code: "unauthenticated", message: input.copy.access.unauthenticated },
    };
  }
  if (!input.premium) {
    return {
      status: 403,
      body: { ok: false, code: "plan_not_included", message: input.copy.access.plan },
    };
  }
  if (input.channel !== "whatsapp" && input.channel !== "phone") {
    return { status: 404, body: { ok: false, code: "unknown_channel", message: input.copy.access.unknown } };
  }

  const source = input.body && typeof input.body === "object" ? input.body : {};
  const saved = await readChannelSecrets(input.user.tenantId, input.channel);

  if (input.channel === "whatsapp") {
    const parsed = whatsAppBodySchema.safeParse(source);
    if (!parsed.success) {
      return { status: 400, body: { ok: false, code: "invalid", message: input.copy.access.invalid } };
    }
    const resolved = resolveWhatsAppTestInput(saved, parsed.data);
    const result = await testWhatsAppConnection({ ...resolved, fetcher: input.fetcher, timeoutMs: input.timeoutMs });
    return { status: 200, body: whatsAppResponse(input.copy, result) };
  }

  const parsed = phoneBodySchema.safeParse(source);
  if (!parsed.success) {
    return { status: 400, body: { ok: false, code: "invalid", message: input.copy.access.invalid } };
  }
  const resolved = resolvePhoneTestInput(saved, parsed.data);
  const result = await testPhoneConnection({ ...resolved, fetcher: input.fetcher, timeoutMs: input.timeoutMs });
  return { status: 200, body: phoneResponse(input.copy, result) };
}
