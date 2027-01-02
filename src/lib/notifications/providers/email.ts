import { fetchBounded } from "@/lib/channels/fetch-bounded";

const SEND_TIMEOUT_MS = 8000;
const RESEND_ENDPOINT = "https://api.resend.com/emails";

export type EmailSendResult = {
  ok: boolean;
  skipped: boolean;
  providerMessageId: string;
  error: string;
};

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export type EmailSendInput = EmailMessage & {
  fetcher?: typeof fetch;
};

export type EmailProvider = {
  id: string;
  isConfigured: () => boolean;
  send: (input: EmailSendInput) => Promise<EmailSendResult>;
};

export type EmailEnvConfig = {
  ready: boolean;
  apiKey: string;
  from: string;
};

function clip(value: string, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

/** Platform email is ready only when both the API key and from-address are set. */
export function loadEmailEnvConfig(
  env: NodeJS.ProcessEnv = process.env,
): EmailEnvConfig {
  const apiKey = clip(env.RESEND_API_KEY ?? "", 200);
  const from = clip(env.EMAIL_FROM ?? "", 200);
  return { ready: Boolean(apiKey && from), apiKey, from };
}

export function emailNotificationsConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return loadEmailEnvConfig(env).ready;
}

function skipped(error: string): EmailSendResult {
  return { ok: false, skipped: true, providerMessageId: "", error };
}

function failed(error: string): EmailSendResult {
  return { ok: false, skipped: false, providerMessageId: "", error };
}

/** Resend transactional adapter. Swap this object to change providers later. */
export const resendEmailProvider: EmailProvider = {
  id: "resend",
  isConfigured: () => emailNotificationsConfigured(),
  send: sendWithResend,
};

let activeProvider: EmailProvider = resendEmailProvider;

export function getEmailProvider(): EmailProvider {
  return activeProvider;
}

/** Test helper: replace the active provider without changing call sites. */
export function setEmailProvider(provider: EmailProvider | null) {
  activeProvider = provider ?? resendEmailProvider;
}

async function sendWithResend(input: EmailSendInput): Promise<EmailSendResult> {
  const config = loadEmailEnvConfig();
  if (!config.ready) {
    return skipped("email_not_configured");
  }
  const to = clip(input.to, 120).toLowerCase();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return skipped("missing_recipient");
  }

  const fetched = await fetchBounded(
    input.fetcher ?? fetch,
    RESEND_ENDPOINT,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.from,
        to: [to],
        subject: clip(input.subject, 180),
        html: input.html,
        text: input.text,
      }),
    },
    SEND_TIMEOUT_MS,
  );

  if (fetched.timeout) return failed("email_timeout");
  if ("error" in fetched && fetched.error) return failed("email_network");
  if (!("response" in fetched) || !fetched.response) return failed("email_network");

  const response = fetched.response;
  let payload: { id?: string; message?: string; name?: string } = {};
  try {
    payload = JSON.parse(await response.text()) as typeof payload;
  } catch {
    payload = {};
  }
  if (!response.ok) {
    const detail = payload.message ? String(payload.message).slice(0, 180) : `http_${response.status}`;
    return failed(detail);
  }
  return {
    ok: true,
    skipped: false,
    providerMessageId: String(payload.id ?? "").slice(0, 120),
    error: "",
  };
}

/** Sends one transactional email through the active provider. Missing env skips cleanly. */
export async function sendEmailNotification(input: EmailSendInput): Promise<EmailSendResult> {
  const provider = getEmailProvider();
  if (!provider.isConfigured()) {
    return skipped("email_not_configured");
  }
  return provider.send(input);
}
