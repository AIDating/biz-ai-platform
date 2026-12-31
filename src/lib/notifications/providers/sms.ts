import { readChannelSecrets } from "@/lib/channels/store";
import { fetchBounded } from "@/lib/channels/fetch-bounded";
import { TWILIO_ACCOUNT_SID } from "@/lib/channels/sid";
import { loadTenantNotificationSettings } from "@/lib/notifications/config";

const SEND_TIMEOUT_MS = 8000;

export type SmsSendResult = {
  ok: boolean;
  skipped: boolean;
  providerMessageId: string;
  error: string;
};

export type SmsSendInput = {
  tenantId: string;
  to: string;
  text: string;
  fetcher?: typeof fetch;
};

function e164(value: string): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits ? `+${digits}` : "";
}

export async function loadSmsSendConfig(tenantId: string) {
  const [phone, settings] = await Promise.all([
    readChannelSecrets(tenantId, "phone"),
    loadTenantNotificationSettings(tenantId),
  ]);
  const accountSid = phone.fields.accountSid ?? "";
  const authToken = phone.secrets.authToken ?? "";
  const sender = settings.smsSender || phone.fields.phoneNumber || "";
  const messagingServiceSid = settings.smsMessagingServiceSid;
  const ready = Boolean(
    TWILIO_ACCOUNT_SID.test(accountSid) && authToken && (sender || messagingServiceSid),
  );
  return { ready, accountSid, authToken, sender, messagingServiceSid };
}

/** Sends an SMS through the tenant Twilio account. Missing credentials skip cleanly. */
export async function sendSmsNotification(input: SmsSendInput): Promise<SmsSendResult> {
  const config = await loadSmsSendConfig(input.tenantId);
  if (!config.ready) {
    return { ok: false, skipped: true, providerMessageId: "", error: "sms_not_configured" };
  }
  const to = e164(input.to);
  if (!to) {
    return { ok: false, skipped: true, providerMessageId: "", error: "missing_recipient" };
  }

  const params = new URLSearchParams();
  params.set("To", to);
  params.set("Body", input.text.slice(0, 1600));
  if (config.messagingServiceSid) params.set("MessagingServiceSid", config.messagingServiceSid);
  else params.set("From", config.sender);

  const fetched = await fetchBounded(
    input.fetcher ?? fetch,
    `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    },
    SEND_TIMEOUT_MS,
  );

  if (fetched.timeout) {
    return { ok: false, skipped: false, providerMessageId: "", error: "sms_timeout" };
  }
  if ("error" in fetched && fetched.error) {
    return { ok: false, skipped: false, providerMessageId: "", error: "sms_network" };
  }
  if (!("response" in fetched) || !fetched.response) {
    return { ok: false, skipped: false, providerMessageId: "", error: "sms_network" };
  }

  const response = fetched.response;
  let payload: { sid?: string; message?: string } = {};
  try {
    payload = JSON.parse(await response.text()) as typeof payload;
  } catch {
    payload = {};
  }
  if (!response.ok) {
    const detail = payload.message ? String(payload.message).slice(0, 180) : `http_${response.status}`;
    return { ok: false, skipped: false, providerMessageId: "", error: detail };
  }
  return {
    ok: true,
    skipped: false,
    providerMessageId: String(payload.sid ?? "").slice(0, 120),
    error: "",
  };
}
