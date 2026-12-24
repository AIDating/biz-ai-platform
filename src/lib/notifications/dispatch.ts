import { Prisma } from "@prisma/client";
import { workerDisplayName } from "@/lib/booking-plan";
import { deriveClientKey, normalizePhoneDigits } from "@/lib/client-identity";
import { isClientBlocked } from "@/lib/clients";
import { basePrisma } from "@/lib/db";
import {
  buildDedupeKey,
  eventDedupePrefix,
  isReminderEvent,
  loadTenantNotificationSettings,
  type NotificationChannel,
  type NotificationEvent,
  type TenantNotificationSettings,
} from "@/lib/notifications/config";
import { findClientOptOut } from "@/lib/notifications/opt-out";
import { sendSmsNotification, type SmsSendResult } from "@/lib/notifications/providers/sms";
import { sendWhatsAppNotification, type WhatsAppSendResult } from "@/lib/notifications/providers/whatsapp";
import { isWithinQuietHours } from "@/lib/notifications/quiet-hours";
import { buildNotificationMessage } from "@/lib/notifications/templates";

export type DispatchResult = {
  status: "sent" | "failed" | "skipped" | "opted_out" | "deferred";
  channel: NotificationChannel;
  error: string;
};

export type DispatchAppointment = {
  id: string;
  tenantId: string;
  visitorId: string | null;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  service: string;
  startsAt: Date;
  status: string;
  workerId: string | null;
};

export type NotificationLogWrite = {
  tenantId: string;
  appointmentId: string | null;
  clientKey: string;
  event: string;
  channel: string;
  recipient: string;
  status: string;
  dedupeKey: string;
  providerMessageId?: string;
  error?: string;
  scheduledFor?: Date | null;
  sentAt?: Date | null;
};

export type DispatchDeps = {
  now?: Date;
  loadSettings?: (tenantId: string) => Promise<TenantNotificationSettings>;
  loadAppointment?: (tenantId: string, appointmentId: string) => Promise<DispatchAppointment | null>;
  loadContext?: (tenantId: string, appointment: DispatchAppointment) => Promise<{
    businessName: string;
    timeZone: string;
    workerName: string;
  }>;
  isOptedOut?: (tenantId: string, appointment: DispatchAppointment, clientKey: string) => Promise<boolean>;
  isBlocked?: (tenantId: string, appointment: DispatchAppointment) => Promise<boolean>;
  findExistingLogs?: (tenantId: string, prefix: string) => Promise<Array<{ dedupeKey: string; status: string }>>;
  writeLog?: (row: NotificationLogWrite) => Promise<"created" | "duplicate">;
  insideWhatsAppWindow?: (tenantId: string, phone: string) => Promise<boolean>;
  sendWhatsApp?: (input: {
    tenantId: string;
    to: string;
    text: string;
    templateName?: string;
    language: "ro" | "en";
    insideSessionWindow: boolean;
  }) => Promise<WhatsAppSendResult>;
  sendSms?: (input: { tenantId: string; to: string; text: string }) => Promise<SmsSendResult>;
};

const TERMINAL_SUCCESS = new Set(["sent", "opted_out"]);

function recipientPhone(appointment: DispatchAppointment): string {
  return normalizePhoneDigits(appointment.clientPhone);
}

async function defaultLoadAppointment(tenantId: string, appointmentId: string) {
  return basePrisma.appointment.findFirst({ where: { id: appointmentId, tenantId } });
}

async function defaultLoadContext(tenantId: string, appointment: DispatchAppointment) {
  const [agent, worker] = await Promise.all([
    basePrisma.agentProfile.findFirst({
      where: { tenantId },
      select: { businessName: true, timezone: true },
    }),
    appointment.workerId
      ? basePrisma.worker.findFirst({ where: { id: appointment.workerId, tenantId } })
      : Promise.resolve(null),
  ]);
  return {
    businessName: agent?.businessName ?? "",
    timeZone: agent?.timezone ?? "Europe/Bucharest",
    workerName: worker ? workerDisplayName(worker, "ro") : "",
  };
}

async function defaultFindLogs(tenantId: string, prefix: string) {
  return basePrisma.notificationLog.findMany({
    where: { tenantId, dedupeKey: { startsWith: prefix } },
    select: { dedupeKey: true, status: true },
  });
}

async function defaultWriteLog(row: NotificationLogWrite): Promise<"created" | "duplicate"> {
  const data = {
    appointmentId: row.appointmentId,
    clientKey: row.clientKey,
    event: row.event,
    channel: row.channel,
    recipient: row.recipient,
    status: row.status,
    providerMessageId: row.providerMessageId ?? "",
    error: row.error ?? "",
    scheduledFor: row.scheduledFor ?? null,
    sentAt: row.sentAt ?? null,
  };
  try {
    await basePrisma.notificationLog.create({
      data: {
        tenantId: row.tenantId,
        dedupeKey: row.dedupeKey,
        ...data,
      },
    });
    return "created";
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      await basePrisma.notificationLog.updateMany({
        where: { tenantId: row.tenantId, dedupeKey: row.dedupeKey },
        data,
      });
      return "duplicate";
    }
    throw error;
  }
}

async function defaultInsideWhatsAppWindow(tenantId: string, phone: string) {
  const digits = normalizePhoneDigits(phone);
  if (!digits) return false;
  const visitor = await basePrisma.visitor.findFirst({
    where: { tenantId, anonKey: `wa-${digits}` },
    select: { id: true },
  });
  if (!visitor) return false;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const inbound = await basePrisma.message.findFirst({
    where: {
      tenantId,
      role: "user",
      createdAt: { gte: since },
      conversation: { visitorId: visitor.id, channel: "whatsapp" },
    },
    select: { id: true },
  });
  return Boolean(inbound);
}

async function writeSafe(deps: DispatchDeps, row: NotificationLogWrite) {
  const writeLog = deps.writeLog ?? defaultWriteLog;
  try {
    return await writeLog(row);
  } catch {
    return "created";
  }
}

/**
 * Sends one appointment notification. Never throws: booking flows call this
 * after commit and must keep working if a provider or the log write fails.
 */
export async function dispatchNotification(
  input: {
    tenantId: string;
    appointmentId: string;
    event: NotificationEvent;
    scheduledFor?: Date | null;
  },
  deps: DispatchDeps = {},
): Promise<DispatchResult> {
  try {
    return await dispatchNotificationInner(input, deps);
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 180) : "dispatch_failed";
    return { status: "failed", channel: "none", error: message };
  }
}

async function dispatchNotificationInner(
  input: {
    tenantId: string;
    appointmentId: string;
    event: NotificationEvent;
    scheduledFor?: Date | null;
  },
  deps: DispatchDeps,
): Promise<DispatchResult> {
  const now = deps.now ?? new Date();
  const loadSettings = deps.loadSettings ?? loadTenantNotificationSettings;
  const loadAppointment = deps.loadAppointment ?? defaultLoadAppointment;
  const loadContext = deps.loadContext ?? defaultLoadContext;
  const settings = await loadSettings(input.tenantId);
  if (!settings.enabled || !settings.events[input.event]) {
    return { status: "skipped", channel: "none", error: "disabled" };
  }

  const appointment = await loadAppointment(input.tenantId, input.appointmentId);
  if (!appointment) return { status: "skipped", channel: "none", error: "missing_appointment" };

  const context = await loadContext(input.tenantId, appointment);
  if (isReminderEvent(input.event) && isWithinQuietHours(now, context.timeZone, settings.quietHours)) {
    return { status: "deferred", channel: "none", error: "quiet_hours" };
  }

  const clientKey = deriveClientKey({
    phone: appointment.clientPhone,
    email: appointment.clientEmail,
    visitorId: appointment.visitorId,
  }) ?? "";

  const optedOut = deps.isOptedOut
    ? await deps.isOptedOut(input.tenantId, appointment, clientKey)
    : await findClientOptOut(input.tenantId, { phone: appointment.clientPhone, clientKey });
  if (optedOut) {
    const phone = recipientPhone(appointment);
    await writeSafe(deps, {
      tenantId: input.tenantId,
      appointmentId: appointment.id,
      clientKey,
      event: input.event,
      channel: "none",
      recipient: phone,
      status: "opted_out",
      dedupeKey: buildDedupeKey({
        appointmentId: appointment.id,
        event: input.event,
        startsAt: appointment.startsAt,
        channel: "none",
      }),
      error: "opted_out",
      scheduledFor: input.scheduledFor ?? null,
    });
    return { status: "opted_out", channel: "none", error: "opted_out" };
  }

  if (isReminderEvent(input.event) && settings.skipRemindersForBlocked) {
    const blocked = deps.isBlocked
      ? await deps.isBlocked(input.tenantId, appointment)
      : await isClientBlocked(input.tenantId, {
          visitorId: appointment.visitorId,
          phone: appointment.clientPhone,
          email: appointment.clientEmail,
        });
    if (blocked) {
      await writeSafe(deps, {
        tenantId: input.tenantId,
        appointmentId: appointment.id,
        clientKey,
        event: input.event,
        channel: "none",
        recipient: recipientPhone(appointment),
        status: "skipped",
        dedupeKey: buildDedupeKey({
          appointmentId: appointment.id,
          event: input.event,
          startsAt: appointment.startsAt,
          channel: "none",
        }),
        error: "blocked_client",
        scheduledFor: input.scheduledFor ?? null,
      });
      return { status: "skipped", channel: "none", error: "blocked_client" };
    }
  }

  const prefix = eventDedupePrefix({
    appointmentId: appointment.id,
    event: input.event,
    startsAt: appointment.startsAt,
  });
  const existing = deps.findExistingLogs
    ? await deps.findExistingLogs(input.tenantId, prefix)
    : await defaultFindLogs(input.tenantId, prefix);
  if (existing.some((row) => TERMINAL_SUCCESS.has(row.status))) {
    return { status: "skipped", channel: "none", error: "duplicate" };
  }

  const phone = recipientPhone(appointment);
  if (!phone) {
    await writeSafe(deps, {
      tenantId: input.tenantId,
      appointmentId: appointment.id,
      clientKey,
      event: input.event,
      channel: "none",
      recipient: "",
      status: "skipped",
      dedupeKey: buildDedupeKey({
        appointmentId: appointment.id,
        event: input.event,
        startsAt: appointment.startsAt,
        channel: "none",
      }),
      error: "missing_recipient",
      scheduledFor: input.scheduledFor ?? null,
    });
    return { status: "skipped", channel: "none", error: "missing_recipient" };
  }

  const text = buildNotificationMessage({
    event: input.event,
    language: settings.language,
    businessName: context.businessName,
    service: appointment.service,
    workerName: context.workerName,
    startsAt: appointment.startsAt,
    timeZone: context.timeZone,
    clientName: appointment.clientName,
  });

  const sendWhatsApp = deps.sendWhatsApp ?? sendWhatsAppNotification;
  const sendSms = deps.sendSms ?? sendSmsNotification;
  const insideWindow = deps.insideWhatsAppWindow
    ? await deps.insideWhatsAppWindow(input.tenantId, phone)
    : await defaultInsideWhatsAppWindow(input.tenantId, phone);

  let lastError = "no_channel";
  for (const channel of settings.channelOrder) {
    if (channel !== "whatsapp" && channel !== "sms") continue;
    const dedupeKey = buildDedupeKey({
      appointmentId: appointment.id,
      event: input.event,
      startsAt: appointment.startsAt,
      channel,
    });
    const prior = existing.find((row) => row.dedupeKey === dedupeKey);
    if (prior && TERMINAL_SUCCESS.has(prior.status)) {
      return { status: "skipped", channel, error: "duplicate" };
    }

    const result =
      channel === "whatsapp"
        ? await sendWhatsApp({
            tenantId: input.tenantId,
            to: phone,
            text,
            templateName: settings.templateNames[input.event],
            language: settings.language,
            insideSessionWindow: insideWindow,
          })
        : await sendSms({ tenantId: input.tenantId, to: phone, text });

    if (result.ok) {
      await writeSafe(deps, {
        tenantId: input.tenantId,
        appointmentId: appointment.id,
        clientKey,
        event: input.event,
        channel,
        recipient: phone,
        status: "sent",
        dedupeKey,
        providerMessageId: result.providerMessageId,
        scheduledFor: input.scheduledFor ?? null,
        sentAt: now,
      });
      return { status: "sent", channel, error: "" };
    }

    lastError = result.error || `${channel}_failed`;
    if (!result.skipped) {
      await writeSafe(deps, {
        tenantId: input.tenantId,
        appointmentId: appointment.id,
        clientKey,
        event: input.event,
        channel,
        recipient: phone,
        status: "failed",
        dedupeKey,
        error: lastError,
        scheduledFor: input.scheduledFor ?? null,
      });
    }
  }

  await writeSafe(deps, {
    tenantId: input.tenantId,
    appointmentId: appointment.id,
    clientKey,
    event: input.event,
    channel: "none",
    recipient: phone,
    status: "skipped",
    dedupeKey: buildDedupeKey({
      appointmentId: appointment.id,
      event: input.event,
      startsAt: appointment.startsAt,
      channel: "none",
    }),
    error: lastError,
    scheduledFor: input.scheduledFor ?? null,
  });
  return { status: lastError === "no_channel" ? "skipped" : "skipped", channel: "none", error: lastError };
}

/** Booking-safe wrapper: logs internally and never rejects. */
export function dispatchNotificationSafe(
  input: {
    tenantId: string;
    appointmentId: string;
    event: NotificationEvent;
    scheduledFor?: Date | null;
  },
  deps: DispatchDeps = {},
): Promise<DispatchResult> {
  return dispatchNotification(input, deps).catch(() => ({
    status: "failed" as const,
    channel: "none" as const,
    error: "dispatch_failed",
  }));
}
