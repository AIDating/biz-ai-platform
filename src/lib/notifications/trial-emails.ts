import { Prisma } from "@prisma/client";
import { billingPageUrl } from "@/lib/app-origin";
import { basePrisma } from "@/lib/db";
import { loadTenantNotificationSettings } from "@/lib/notifications/config";
import { buildTrialEmail } from "@/lib/notifications/email-templates";
import { sendEmailNotification, type EmailSendResult } from "@/lib/notifications/providers/email";
import {
  trialEmailDedupeKey,
  trialEmailEventForTenant,
  trialEndsAt,
  type TrialEmailEvent,
} from "@/lib/notifications/trial";

export type TrialEmailScanSummary = {
  scanned: number;
  sent: number;
  skipped: number;
  failed: number;
};

export type TrialOwner = {
  id: string;
  email: string;
  name: string;
};

export type TrialTenant = {
  id: string;
  name: string;
  createdAt: Date;
  subscriptionStatus: string;
};

export type TrialEmailDeps = {
  now?: Date;
  billingUrl?: string;
  loadTenants?: () => Promise<TrialTenant[]>;
  loadOwners?: (tenantId: string) => Promise<TrialOwner[]>;
  loadLanguage?: (tenantId: string) => Promise<"ro" | "en">;
  loadBusinessName?: (tenantId: string, fallback: string) => Promise<string>;
  loadTimeZone?: (tenantId: string) => Promise<string>;
  findLog?: (tenantId: string, dedupeKey: string) => Promise<{ status: string } | null>;
  writeLog?: (row: {
    tenantId: string;
    event: string;
    recipient: string;
    status: string;
    dedupeKey: string;
    providerMessageId?: string;
    error?: string;
    sentAt?: Date | null;
  }) => Promise<void>;
  sendEmail?: (input: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }) => Promise<EmailSendResult>;
};

function tally(summary: TrialEmailScanSummary, status: "sent" | "failed" | "skipped") {
  if (status === "sent") summary.sent += 1;
  else if (status === "failed") summary.failed += 1;
  else summary.skipped += 1;
}

async function defaultLoadTenants(): Promise<TrialTenant[]> {
  return basePrisma.tenant.findMany({
    where: { subscriptionStatus: "trial" },
    select: { id: true, name: true, createdAt: true, subscriptionStatus: true },
  });
}

async function defaultLoadOwners(tenantId: string): Promise<TrialOwner[]> {
  return basePrisma.user.findMany({
    where: { tenantId, role: "owner" },
    select: { id: true, email: true, name: true },
  });
}

async function defaultFindLog(tenantId: string, dedupeKey: string) {
  return basePrisma.notificationLog.findFirst({
    where: { tenantId, dedupeKey },
    select: { status: true },
  });
}

async function defaultWriteLog(row: {
  tenantId: string;
  event: string;
  recipient: string;
  status: string;
  dedupeKey: string;
  providerMessageId?: string;
  error?: string;
  sentAt?: Date | null;
}) {
  const data = {
    appointmentId: null as string | null,
    clientKey: "",
    event: row.event,
    channel: "email",
    recipient: row.recipient,
    status: row.status,
    providerMessageId: row.providerMessageId ?? "",
    error: row.error ?? "",
    sentAt: row.sentAt ?? null,
  };
  try {
    await basePrisma.notificationLog.create({
      data: { tenantId: row.tenantId, dedupeKey: row.dedupeKey, ...data },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      await basePrisma.notificationLog.updateMany({
        where: { tenantId: row.tenantId, dedupeKey: row.dedupeKey, status: { not: "sent" } },
        data,
      });
      return;
    }
    throw error;
  }
}

async function dispatchOwnerTrialEmail(input: {
  tenant: TrialTenant;
  owner: TrialOwner;
  event: TrialEmailEvent;
  now: Date;
  deps: TrialEmailDeps;
}): Promise<"sent" | "failed" | "skipped"> {
  const dedupeKey = trialEmailDedupeKey(input.event, input.owner.id);
  const findLog = input.deps.findLog ?? defaultFindLog;
  const existing = await findLog(input.tenant.id, dedupeKey);
  if (existing?.status === "sent") return "skipped";

  const language = input.deps.loadLanguage
    ? await input.deps.loadLanguage(input.tenant.id)
    : (await loadTenantNotificationSettings(input.tenant.id)).language;
  const businessName = input.deps.loadBusinessName
    ? await input.deps.loadBusinessName(input.tenant.id, input.tenant.name)
    : (
        await basePrisma.agentProfile.findFirst({
          where: { tenantId: input.tenant.id },
          select: { businessName: true },
        })
      )?.businessName || input.tenant.name;
  const timeZone = input.deps.loadTimeZone
    ? await input.deps.loadTimeZone(input.tenant.id)
    : (
        await basePrisma.agentProfile.findFirst({
          where: { tenantId: input.tenant.id },
          select: { timezone: true },
        })
      )?.timezone || "Europe/Bucharest";

  const rendered = buildTrialEmail({
    kind: input.event,
    language,
    businessName,
    billingUrl: input.deps.billingUrl ?? billingPageUrl(),
    trialEndsAt: trialEndsAt(input.tenant.createdAt),
    timeZone,
  });

  const writeLog = input.deps.writeLog ?? defaultWriteLog;
  const to = String(input.owner.email ?? "").trim().toLowerCase();
  if (!to) {
    await writeLog({
      tenantId: input.tenant.id,
      event: input.event,
      recipient: "",
      status: "skipped",
      dedupeKey,
      error: "missing_recipient",
    });
    return "skipped";
  }

  const sendEmail = input.deps.sendEmail ?? sendEmailNotification;
  const result = await sendEmail({
    to,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  });

  if (result.ok) {
    await writeLog({
      tenantId: input.tenant.id,
      event: input.event,
      recipient: to,
      status: "sent",
      dedupeKey,
      providerMessageId: result.providerMessageId,
      sentAt: input.now,
    });
    return "sent";
  }

  await writeLog({
    tenantId: input.tenant.id,
    event: input.event,
    recipient: to,
    status: result.skipped ? "skipped" : "failed",
    dedupeKey,
    error: result.error || "email_failed",
  });
  return result.skipped ? "skipped" : "failed";
}

/** Sends trial-ending and trial-ended emails to business owners. Deduped in NotificationLog. */
export async function scanAndDispatchTrialEmails(deps: TrialEmailDeps = {}): Promise<TrialEmailScanSummary> {
  const now = deps.now ?? new Date();
  const summary: TrialEmailScanSummary = { scanned: 0, sent: 0, skipped: 0, failed: 0 };
  const tenants = deps.loadTenants ? await deps.loadTenants() : await defaultLoadTenants();
  const loadOwners = deps.loadOwners ?? defaultLoadOwners;

  for (const tenant of tenants) {
    const event = trialEmailEventForTenant({
      status: tenant.subscriptionStatus,
      createdAt: tenant.createdAt,
      now,
    });
    if (!event) continue;
    const owners = await loadOwners(tenant.id);
    for (const owner of owners) {
      summary.scanned += 1;
      try {
        const status = await dispatchOwnerTrialEmail({ tenant, owner, event, now, deps });
        tally(summary, status);
      } catch {
        tally(summary, "failed");
      }
    }
  }

  return summary;
}
