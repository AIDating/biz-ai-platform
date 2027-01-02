import { createHmac, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { hasPremiumPlan } from "@/lib/billing";
import { handleInbound } from "@/lib/chat";
import { basePrisma } from "@/lib/db";
import { readChannelSecrets } from "@/lib/channels/store";
import { getTenantPlan } from "@/lib/plan-access";
import { handleWhatsAppOptOutKeyword } from "@/lib/notifications/opt-out";
import { captureException } from "@/lib/monitoring/capture";
import { findTenantByPublicKey } from "@/lib/tenants";

/**
 * WhatsApp Cloud API adapter.
 *
 * Inbound: Meta posts to /api/channels/whatsapp/<publicKey>. The payload is
 * verified with the app secret, each message id is recorded once, and the text
 * goes through the same handleInbound() the widget uses. The reply is sent back
 * with the tenant's own access token — RedLine never borrows a platform key.
 */

const GRAPH_VERSION = "v21.0";
const MAX_REPLY_CHARS = 4096;

export type WhatsAppMessage = { id: string; from: string; text: string };

export type WhatsAppPayload = {
  phoneNumberId: string;
  displayPhoneNumber: string;
  messages: WhatsAppMessage[];
  ignored: number;
};

/** GET handshake: Meta expects the challenge echoed back, once the token matches. */
export function verifyWhatsAppChallenge(params: URLSearchParams, expectedToken: string) {
  const mode = params.get("hub.mode");
  const token = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");
  if (mode !== "subscribe" || !token || !challenge) return null;
  if (!expectedToken || token !== expectedToken) return null;
  return challenge;
}

/** X-Hub-Signature-256 is sha256 HMAC over the raw body, keyed with the app secret. */
export function verifyWhatsAppSignature(rawBody: string, header: string | null, appSecret: string) {
  if (!header || !appSecret) return false;
  const [algorithm, digest] = header.split("=");
  if (algorithm !== "sha256" || !digest) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  const given = Buffer.from(digest, "hex");
  const wanted = Buffer.from(expected, "hex");
  if (given.length !== wanted.length) return false;
  return timingSafeEqual(given, wanted);
}

/** Reads both the current Cloud API shape and the older single-change variant. */
export function parseWhatsAppPayload(payload: unknown): WhatsAppPayload {
  const result: WhatsAppPayload = { phoneNumberId: "", displayPhoneNumber: "", messages: [], ignored: 0 };
  const entries = (payload as { entry?: unknown[] } | null)?.entry;
  if (!Array.isArray(entries)) return result;

  for (const entry of entries) {
    const changes = (entry as { changes?: unknown[] } | null)?.changes;
    if (!Array.isArray(changes)) continue;
    for (const change of changes) {
      const value = (change as { value?: Record<string, unknown> } | null)?.value;
      if (!value) continue;
      const metadata = value.metadata as { phone_number_id?: string; display_phone_number?: string } | undefined;
      if (metadata?.phone_number_id) result.phoneNumberId = metadata.phone_number_id;
      if (metadata?.display_phone_number) result.displayPhoneNumber = metadata.display_phone_number;
      const messages = value.messages;
      if (!Array.isArray(messages)) continue;
      for (const raw of messages) {
        const message = raw as {
          id?: string;
          from?: string;
          type?: string;
          text?: { body?: string };
          button?: { text?: string };
          interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
        };
        const from = String(message.from ?? "").replace(/\D/g, "");
        const id = String(message.id ?? "");
        const text =
          message.text?.body ??
          message.button?.text ??
          message.interactive?.button_reply?.title ??
          message.interactive?.list_reply?.title ??
          "";
        if (!id || !from || !text.trim()) {
          result.ignored += 1;
          continue;
        }
        result.messages.push({ id, from, text: text.trim().slice(0, 2000) });
      }
    }
  }
  return result;
}

export async function sendWhatsAppText(input: {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  text: string;
  fetcher?: typeof fetch;
}) {
  const body = {
    messaging_product: "whatsapp",
    to: input.to,
    type: "text",
    text: { preview_url: false, body: input.text.slice(0, MAX_REPLY_CHARS) },
  };
  try {
    const response = await (input.fetcher ?? fetch)(
      `https://graph.facebook.com/${GRAPH_VERSION}/${input.phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${input.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      },
    );
    return { ok: response.ok, status: response.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

export type WebhookResult = { status: number; body: Record<string, unknown> };

export async function handleWhatsAppWebhook(input: {
  publicKey: string;
  rawBody: string;
  signature: string | null;
  fetcher?: typeof fetch;
}): Promise<WebhookResult> {
  const tenant = await findTenantByPublicKey(input.publicKey);
  if (!tenant) return { status: 404, body: { error: "not_found" } };

  const config = await readChannelSecrets(tenant.id, "whatsapp");
  if (!config.enabled) return { status: 403, body: { error: "channel_disabled" } };

  if (!hasPremiumPlan(await getTenantPlan(tenant.id))) {
    return { status: 403, body: { error: "plan_not_included" } };
  }

  const appSecret = config.secrets.appSecret ?? "";
  if (!appSecret) return { status: 503, body: { error: "not_configured" } };
  if (!verifyWhatsAppSignature(input.rawBody, input.signature, appSecret)) {
    return { status: 401, body: { error: "bad_signature" } };
  }

  let payload: unknown;
  try {
    payload = JSON.parse(input.rawBody);
  } catch {
    return { status: 400, body: { error: "bad_json" } };
  }
  const parsed = parseWhatsAppPayload(payload);
  if (parsed.phoneNumberId && config.fields.phoneNumberId && parsed.phoneNumberId !== config.fields.phoneNumberId) {
    return { status: 202, body: { error: "wrong_number" } };
  }

  let replied = 0;
  let duplicates = 0;
  let failed = 0;

  for (const message of parsed.messages) {
    // Meta retries a webhook when the answer is slow; the message id keeps a
    // retry from creating a second booking.
    const already = await basePrisma.channelEvent.findUnique({
      where: { tenantId_channel_externalId: { tenantId: tenant.id, channel: "whatsapp", externalId: message.id } },
      select: { id: true },
    });
    if (already) {
      duplicates += 1;
      continue;
    }

    try {
      await basePrisma.channelEvent.create({
        data: {
          tenantId: tenant.id,
          channel: "whatsapp",
          externalId: message.id,
          kind: "message",
          status: "received",
          detail: message.from.slice(-4),
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        duplicates += 1;
        continue;
      }
      throw error;
    }

    try {
      const optOut = await handleWhatsAppOptOutKeyword({
        tenantId: tenant.id,
        phone: message.from,
        text: message.text,
      });
      const reply = optOut.handled
        ? optOut.reply
        : (
            await handleInbound({
              tenantId: tenant.id,
              channel: "whatsapp",
              visitorKey: `wa-${message.from}`,
              text: message.text,
            })
          ).reply;
      if (!reply.trim()) {
        await basePrisma.channelEvent.updateMany({
          where: { tenantId: tenant.id, channel: "whatsapp", externalId: message.id },
          data: { status: "received" },
        });
        continue;
      }
      const sent = await sendWhatsAppText({
        phoneNumberId: config.fields.phoneNumberId ?? parsed.phoneNumberId,
        accessToken: config.secrets.accessToken ?? "",
        to: message.from,
        text: reply,
        fetcher: input.fetcher,
      });
      await basePrisma.channelEvent.updateMany({
        where: { tenantId: tenant.id, channel: "whatsapp", externalId: message.id },
        data: { status: sent.ok ? "replied" : "failed" },
      });
      if (sent.ok) replied += 1;
      else failed += 1;
    } catch (error) {
      await captureException(error, { area: "whatsapp-webhook" });
      await basePrisma.channelEvent.updateMany({
        where: { tenantId: tenant.id, channel: "whatsapp", externalId: message.id },
        data: { status: "failed" },
      });
      failed += 1;
    }
  }

  return {
    status: 200,
    body: { received: parsed.messages.length, replied, duplicates, failed, ignored: parsed.ignored },
  };
}
