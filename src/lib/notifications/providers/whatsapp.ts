import { readChannelSecrets } from "@/lib/channels/store";
import { fetchBounded } from "@/lib/channels/fetch-bounded";
import type { NotificationLanguage } from "@/lib/notifications/config";

const GRAPH_VERSION = "v21.0";
const SEND_TIMEOUT_MS = 8000;

export type WhatsAppSendResult = {
  ok: boolean;
  skipped: boolean;
  providerMessageId: string;
  error: string;
};

export type WhatsAppSendInput = {
  tenantId: string;
  to: string;
  text: string;
  templateName?: string;
  language: NotificationLanguage;
  insideSessionWindow: boolean;
  fetcher?: typeof fetch;
};

function digits(value: string): string {
  return String(value ?? "").replace(/\D/g, "");
}

export async function loadWhatsAppSendConfig(tenantId: string) {
  const config = await readChannelSecrets(tenantId, "whatsapp");
  const ready = Boolean(config.enabled && config.fields.phoneNumberId && config.secrets.accessToken);
  return {
    ready,
    phoneNumberId: config.fields.phoneNumberId ?? "",
    accessToken: config.secrets.accessToken ?? "",
  };
}

function templatePayload(input: WhatsAppSendInput) {
  return {
    messaging_product: "whatsapp",
    to: digits(input.to),
    type: "template",
    template: {
      name: String(input.templateName ?? "").trim(),
      language: { code: input.language === "en" ? "en" : "ro" },
    },
  };
}

function textPayload(input: WhatsAppSendInput) {
  return {
    messaging_product: "whatsapp",
    to: digits(input.to),
    type: "text",
    text: { preview_url: false, body: input.text.slice(0, 4096) },
  };
}

/** Sends a WhatsApp notification with the tenant Cloud API credentials. */
export async function sendWhatsAppNotification(input: WhatsAppSendInput): Promise<WhatsAppSendResult> {
  const config = await loadWhatsAppSendConfig(input.tenantId);
  if (!config.ready) {
    return { ok: false, skipped: true, providerMessageId: "", error: "whatsapp_not_configured" };
  }
  const to = digits(input.to);
  if (!to) {
    return { ok: false, skipped: true, providerMessageId: "", error: "missing_recipient" };
  }

  const templateName = String(input.templateName ?? "").trim();
  const useTemplate = Boolean(templateName) && !input.insideSessionWindow;
  if (!useTemplate && !input.insideSessionWindow && !templateName) {
    return { ok: false, skipped: false, providerMessageId: "", error: "whatsapp_outside_session_window" };
  }

  const body = useTemplate ? templatePayload(input) : textPayload(input);
  const fetched = await fetchBounded(
    input.fetcher ?? fetch,
    `https://graph.facebook.com/${GRAPH_VERSION}/${config.phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    SEND_TIMEOUT_MS,
  );

  if (fetched.timeout) {
    return { ok: false, skipped: false, providerMessageId: "", error: "whatsapp_timeout" };
  }
  if ("error" in fetched && fetched.error) {
    return { ok: false, skipped: false, providerMessageId: "", error: "whatsapp_network" };
  }
  if (!("response" in fetched) || !fetched.response) {
    return { ok: false, skipped: false, providerMessageId: "", error: "whatsapp_network" };
  }

  const response = fetched.response;
  let payload: { messages?: Array<{ id?: string }>; error?: { message?: string } } = {};
  try {
    payload = JSON.parse(await response.text()) as typeof payload;
  } catch {
    payload = {};
  }
  if (!response.ok) {
    const detail = payload.error?.message ? String(payload.error.message).slice(0, 180) : `http_${response.status}`;
    return { ok: false, skipped: false, providerMessageId: "", error: detail };
  }
  return {
    ok: true,
    skipped: false,
    providerMessageId: String(payload.messages?.[0]?.id ?? "").slice(0, 120),
    error: "",
  };
}
