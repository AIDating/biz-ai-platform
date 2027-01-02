import { Prisma } from "@prisma/client";
import { workerDisplayName } from "@/lib/booking-plan";
import { deriveClientKey, normalizeClientEmail, normalizePhoneDigits } from "@/lib/client-identity";
import { isClientBlocked } from "@/lib/clients";
import { basePrisma } from "@/lib/db";
import {
  buildDedupeKey,
  dedupeKeyMatchesCycle,
  eventDedupePrefix,
  isReminderEvent,
  loadTenantNotificationSettings,
  NOTIFICATION_CLAIM_CHANNEL,
  NOTIFICATION_CLAIM_STALE_MS,
  NOTIFICATION_EMAIL_CLAIM_CHANNEL,
  type NotificationChannel,
  type NotificationEvent,
  type NotificationLanguage,
  type TenantNotificationSettings,
} from "@/lib/notifications/config";
import { buildAppointmentEmail } from "@/lib/notifications/email-templates";
import { findClientOptOut } from "@/lib/notifications/opt-out";
import { sendEmailNotification, type EmailSendResult } from "@/lib/notifications/providers/email";
import { sendSmsNotification, type SmsSendResult } from "@/lib/notifications/providers/sms";
import { sendWhatsAppNotification, type WhatsAppSendResult } from "@/lib/notifications/providers/whatsapp";
import { isWithinQuietHours } from "@/lib/notifications/quiet-hours";
import { isReminderEligibleStatus, reminderEventForStart } from "@/lib/notifications/reminder-window";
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

export type ExistingNotificationLog = {
  dedupeKey: string;
  status: string;
  event?: string;
};

export type DispatchDeps = {
  now?: Date;
  loadSettings?: (tenantId: string) => Promise<TenantNotificationSettings>;
  loadAppointment?: (tenantId: string, appointmentId: string) => Promise<DispatchAppointment | null>;
  loadContext?: (
    tenantId: string,
    appointment: DispatchAppointment,
    language?: NotificationLanguage,
  ) => Promise<{
    businessName: string;
    timeZone: string;
    workerName: string;
  }>;
  isOptedOut?: (tenantId: string, appointment: DispatchAppointment, clientKey: string) => Promise<boolean>;
  isBlocked?: (tenantId: string, appointment: DispatchAppointment) => Promise<boolean>;
  findExistingLogs?: (tenantId: string, prefix: string) => Promise<ExistingNotificationLog[]>;
  writeLog?: (row: NotificationLogWrite) => Promise<"created" | "duplicate">;
  claimLog?: (row: NotificationLogWrite, now: Date, claimToken: string) => Promise<"claimed" | "duplicate">;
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
  sendEmail?: (input: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }) => Promise<EmailSendResult>;
};

const TERMINAL_SUCCESS = new Set(["sent", "opted_out"]);

function recipientPhone(appointment: DispatchAppointment): string {
  return normalizePhoneDigits(appointment.clientPhone);
}

function recipientEmail(appointment: DispatchAppointment): string {
  return normalizeClientEmail(appointment.clientEmail);
}

function reachableRecipient(appointment: DispatchAppointment): string {
  return recipientPhone(appointment) || recipientEmail(appointment);
}

function combineDispatchResults(phone: DispatchResult | null, email: DispatchResult | null): DispatchResult {
  if (phone?.status === "sent") return phone;
  if (email?.status === "sent") return email;
  if (phone?.status === "failed") return phone;
  if (email?.status === "failed") return email;
  if (phone?.status === "opted_out" || email?.status === "opted_out") {
    return { status: "opted_out", channel: "none", error: "opted_out" };
  }
  if (phone?.status === "deferred" || email?.status === "deferred") {
    return { status: "deferred", channel: "none", error: "quiet_hours" };
  }
  return phone ?? email ?? { status: "skipped", channel: "none", error: "no_channel" };
}

export function notificationWorkerName(
  worker: { customName: string; position: number } | null | undefined,
  language: NotificationLanguage,
): string {
  return worker ? workerDisplayName(worker, language) : "";
}

async function defaultLoadAppointment(tenantId: string, appointmentId: string) {
  return basePrisma.appointment.findFirst({ where: { id: appointmentId, tenantId } });
}

async function defaultLoadContext(
  tenantId: string,
  appointment: DispatchAppointment,
  language: NotificationLanguage = "ro",
) {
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
    workerName: notificationWorkerName(worker, language),
  };
}

async function defaultFindLogs(tenantId: string, prefix: string) {
  return basePrisma.notificationLog.findMany({
    where: { tenantId, dedupeKey: { startsWith: prefix } },
    select: { dedupeKey: true, status: true, event: true },
  });
}

function logData(row: NotificationLogWrite) {
  return {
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
}

async function defaultWriteLog(row: NotificationLogWrite): Promise<"created" | "duplicate"> {
  const data = logData(row);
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
        where: {
          tenantId: row.tenantId,
          dedupeKey: row.dedupeKey,
          status: { notIn: ["sent", "opted_out"] },
        },
        data,
      });
      return "duplicate";
    }
    throw error;
  }
}

export function claimRetryOwnsPending(
  existing: { status: string; providerMessageId: string },
  claimToken: string,
): boolean {
  return existing.status === "pending" && Boolean(claimToken) && existing.providerMessageId === claimToken;
}

async function defaultClaimLog(
  row: NotificationLogWrite,
  now: Date,
  claimToken: string,
): Promise<"claimed" | "duplicate"> {
  const data = { ...logData(row), status: "pending", createdAt: now, providerMessageId: claimToken };
  try {
    await basePrisma.notificationLog.create({
      data: {
        tenantId: row.tenantId,
        dedupeKey: row.dedupeKey,
        ...data,
      },
    });
    return "claimed";
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    const existing = await basePrisma.notificationLog.findFirst({
      where: { tenantId: row.tenantId, dedupeKey: row.dedupeKey },
      select: { status: true, createdAt: true, providerMessageId: true },
    });
    if (!existing || TERMINAL_SUCCESS.has(existing.status)) return "duplicate";
    if (claimRetryOwnsPending(existing, claimToken)) return "claimed";
    const staleBefore = new Date(now.getTime() - NOTIFICATION_CLAIM_STALE_MS);
    if (existing.status === "pending" && existing.createdAt > staleBefore) return "duplicate";
    const updated = await basePrisma.notificationLog.updateMany({
      where: {
        tenantId: row.tenantId,
        dedupeKey: row.dedupeKey,
        OR: [
          { status: { in: ["failed", "skipped"] } },
          { status: "pending", createdAt: { lte: staleBefore } },
        ],
      },
      data: { status: "pending", createdAt: now, error: "", sentAt: null, providerMessageId: claimToken },
    });
    return updated.count > 0 ? "claimed" : "duplicate";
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

async function claimSafe(deps: DispatchDeps, row: NotificationLogWrite, now: Date, claimToken: string) {
  const claimLog = deps.claimLog ?? defaultClaimLog;
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await claimLog(row, now, claimToken);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("claim_failed");
}

function sentCount(logs: ExistingNotificationLog[]): number {
  return logs.filter((row) => row.status === "sent").length;
}

async function confirmationCycle(
  tenantId: string,
  appointment: DispatchAppointment,
  event: NotificationEvent,
  findLogs: (tenantId: string, prefix: string) => Promise<ExistingNotificationLog[]>,
): Promise<number> {
  if (event !== "confirmed" && event !== "cancelled") return 0;
  const opposite = event === "confirmed" ? "cancelled" : "confirmed";
  const oppositeLogs = await findLogs(
    tenantId,
    eventDedupePrefix({ appointmentId: appointment.id, event: opposite, startsAt: appointment.startsAt }),
  );
  const oppositeSent = sentCount(oppositeLogs);
  if (event === "confirmed") return oppositeSent;
  return Math.max(0, oppositeSent - 1);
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
  const findLogs = deps.findExistingLogs ?? defaultFindLogs;
  const settings = await loadSettings(input.tenantId);
  if (!settings.enabled || !settings.events[input.event]) {
    return { status: "skipped", channel: "none", error: "disabled" };
  }

  const appointment = await loadAppointment(input.tenantId, input.appointmentId);
  if (!appointment) return { status: "skipped", channel: "none", error: "missing_appointment" };

  if (isReminderEvent(input.event) && !isReminderEligibleStatus(appointment.status)) {
    return { status: "skipped", channel: "none", error: "appointment_inactive" };
  }

  const context = await loadContext(input.tenantId, appointment, settings.language);
  if (isReminderEvent(input.event) && isWithinQuietHours(now, context.timeZone, settings.quietHours)) {
    return { status: "deferred", channel: "none", error: "quiet_hours" };
  }
  if (isReminderEvent(input.event) && reminderEventForStart(appointment.startsAt, now, settings) !== input.event) {
    return { status: "skipped", channel: "none", error: "outside_reminder_window" };
  }

  const clientKey = deriveClientKey({
    phone: appointment.clientPhone,
    email: appointment.clientEmail,
    visitorId: appointment.visitorId,
  }) ?? "";

  const cycle = await confirmationCycle(input.tenantId, appointment, input.event, findLogs);
  const prefix = eventDedupePrefix({
    appointmentId: appointment.id,
    event: input.event,
    startsAt: appointment.startsAt,
  });
  const existing = (await findLogs(input.tenantId, prefix)).filter((row) =>
    dedupeKeyMatchesCycle(row.dedupeKey, cycle),
  );

  const optedOut = deps.isOptedOut
    ? await deps.isOptedOut(input.tenantId, appointment, clientKey)
    : await findClientOptOut(input.tenantId, {
        phone: appointment.clientPhone,
        email: appointment.clientEmail,
        visitorId: appointment.visitorId,
        clientKey,
      });
  if (optedOut) {
    await writeSafe(deps, {
      tenantId: input.tenantId,
      appointmentId: appointment.id,
      clientKey,
      event: input.event,
      channel: "none",
      recipient: reachableRecipient(appointment),
      status: "opted_out",
      dedupeKey: buildDedupeKey({
        appointmentId: appointment.id,
        event: input.event,
        startsAt: appointment.startsAt,
        channel: "none",
        cycle,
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
        recipient: reachableRecipient(appointment),
        status: "skipped",
        dedupeKey: buildDedupeKey({
          appointmentId: appointment.id,
          event: input.event,
          startsAt: appointment.startsAt,
          channel: "none",
          cycle,
        }),
        error: "blocked_client",
        scheduledFor: input.scheduledFor ?? null,
      });
      return { status: "skipped", channel: "none", error: "blocked_client" };
    }
  }

  const phone = recipientPhone(appointment);
  const email = recipientEmail(appointment);
  const emailWanted = settings.emailEnabled;
  if (!phone && !(emailWanted && email)) {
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
        cycle,
      }),
      error: "missing_recipient",
      scheduledFor: input.scheduledFor ?? null,
    });
    return { status: "skipped", channel: "none", error: "missing_recipient" };
  }

  const phoneAlreadySent = existing.some(
    (row) => TERMINAL_SUCCESS.has(row.status) && (row.dedupeKey.endsWith(":whatsapp") || row.dedupeKey.endsWith(":sms") || /:(whatsapp|sms):c\d+$/.test(row.dedupeKey)),
  );
  const emailDedupeKey = buildDedupeKey({
    appointmentId: appointment.id,
    event: input.event,
    startsAt: appointment.startsAt,
    channel: "email",
    cycle,
  });
  const emailAlreadySent = existing.some(
    (row) => row.dedupeKey === emailDedupeKey && TERMINAL_SUCCESS.has(row.status),
  );

  let phoneResult: DispatchResult | null = null;
  if (phone && !phoneAlreadySent) {
    phoneResult = await dispatchPhoneChannels({
      input,
      deps,
      settings,
      appointment,
      context,
      clientKey,
      cycle,
      existing,
      phone,
      now,
    });
  } else if (phone && phoneAlreadySent) {
    phoneResult = { status: "skipped", channel: "none", error: "duplicate" };
  }

  let emailResult: DispatchResult | null = null;
  if (emailWanted) {
    emailResult = await dispatchAppointmentEmail({
      input,
      deps,
      settings,
      appointment,
      context,
      clientKey,
      cycle,
      email,
      emailDedupeKey,
      emailAlreadySent,
      now,
    });
  }

  if (!phone && emailResult) return emailResult;
  return combineDispatchResults(phoneResult, emailResult);
}

async function dispatchPhoneChannels(args: {
  input: {
    tenantId: string;
    appointmentId: string;
    event: NotificationEvent;
    scheduledFor?: Date | null;
  };
  deps: DispatchDeps;
  settings: TenantNotificationSettings;
  appointment: DispatchAppointment;
  context: { businessName: string; timeZone: string; workerName: string };
  clientKey: string;
  cycle: number;
  existing: ExistingNotificationLog[];
  phone: string;
  now: Date;
}): Promise<DispatchResult> {
  const { input, deps, settings, appointment, context, clientKey, cycle, existing, phone, now } = args;
  const claimKey = buildDedupeKey({
    appointmentId: appointment.id,
    event: input.event,
    startsAt: appointment.startsAt,
    channel: NOTIFICATION_CLAIM_CHANNEL,
    cycle,
  });
  let claimed: "claimed" | "duplicate";
  try {
    claimed = await claimSafe(
      deps,
      {
        tenantId: input.tenantId,
        appointmentId: appointment.id,
        clientKey,
        event: input.event,
        channel: NOTIFICATION_CLAIM_CHANNEL,
        recipient: phone,
        status: "pending",
        dedupeKey: claimKey,
        scheduledFor: input.scheduledFor ?? null,
      },
      new Date(),
      crypto.randomUUID(),
    );
  } catch {
    return { status: "failed", channel: "none", error: "claim_failed" };
  }
  if (claimed !== "claimed") {
    return { status: "skipped", channel: "none", error: "duplicate" };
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
      cycle,
    });
    const prior = existing.find((row) => row.dedupeKey === dedupeKey);
    if (prior && TERMINAL_SUCCESS.has(prior.status)) {
      await writeSafe(deps, {
        tenantId: input.tenantId,
        appointmentId: appointment.id,
        clientKey,
        event: input.event,
        channel: NOTIFICATION_CLAIM_CHANNEL,
        recipient: phone,
        status: "sent",
        dedupeKey: claimKey,
        scheduledFor: input.scheduledFor ?? null,
        sentAt: now,
      });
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
      await writeSafe(deps, {
        tenantId: input.tenantId,
        appointmentId: appointment.id,
        clientKey,
        event: input.event,
        channel: NOTIFICATION_CLAIM_CHANNEL,
        recipient: phone,
        status: "sent",
        dedupeKey: claimKey,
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
      cycle,
    }),
    error: lastError,
    scheduledFor: input.scheduledFor ?? null,
  });
  await writeSafe(deps, {
    tenantId: input.tenantId,
    appointmentId: appointment.id,
    clientKey,
    event: input.event,
    channel: NOTIFICATION_CLAIM_CHANNEL,
    recipient: phone,
    status: "failed",
    dedupeKey: claimKey,
    error: lastError,
    scheduledFor: input.scheduledFor ?? null,
  });
  return { status: "skipped", channel: "none", error: lastError };
}

async function dispatchAppointmentEmail(args: {
  input: {
    tenantId: string;
    appointmentId: string;
    event: NotificationEvent;
    scheduledFor?: Date | null;
  };
  deps: DispatchDeps;
  settings: TenantNotificationSettings;
  appointment: DispatchAppointment;
  context: { businessName: string; timeZone: string; workerName: string };
  clientKey: string;
  cycle: number;
  email: string;
  emailDedupeKey: string;
  emailAlreadySent: boolean;
  now: Date;
}): Promise<DispatchResult> {
  const { input, deps, settings, appointment, context, clientKey, cycle, email, emailDedupeKey, now } = args;
  if (args.emailAlreadySent) {
    return { status: "skipped", channel: "email", error: "duplicate" };
  }
  if (!email) {
    await writeSafe(deps, {
      tenantId: input.tenantId,
      appointmentId: appointment.id,
      clientKey,
      event: input.event,
      channel: "email",
      recipient: "",
      status: "skipped",
      dedupeKey: emailDedupeKey,
      error: "missing_recipient",
      scheduledFor: input.scheduledFor ?? null,
    });
    return { status: "skipped", channel: "email", error: "missing_recipient" };
  }

  const claimKey = buildDedupeKey({
    appointmentId: appointment.id,
    event: input.event,
    startsAt: appointment.startsAt,
    channel: NOTIFICATION_EMAIL_CLAIM_CHANNEL,
    cycle,
  });
  let claimed: "claimed" | "duplicate";
  try {
    claimed = await claimSafe(
      deps,
      {
        tenantId: input.tenantId,
        appointmentId: appointment.id,
        clientKey,
        event: input.event,
        channel: NOTIFICATION_CLAIM_CHANNEL,
        recipient: email,
        status: "pending",
        dedupeKey: claimKey,
        scheduledFor: input.scheduledFor ?? null,
      },
      new Date(),
      crypto.randomUUID(),
    );
  } catch {
    return { status: "failed", channel: "email", error: "claim_failed" };
  }
  if (claimed !== "claimed") {
    return { status: "skipped", channel: "email", error: "duplicate" };
  }

  const rendered = buildAppointmentEmail({
    event: input.event,
    language: settings.language,
    businessName: context.businessName,
    service: appointment.service,
    workerName: context.workerName,
    startsAt: appointment.startsAt,
    timeZone: context.timeZone,
    clientName: appointment.clientName,
  });
  const sendEmail = deps.sendEmail ?? sendEmailNotification;
  const result = await sendEmail({
    to: email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  });

  if (result.ok) {
    await writeSafe(deps, {
      tenantId: input.tenantId,
      appointmentId: appointment.id,
      clientKey,
      event: input.event,
      channel: "email",
      recipient: email,
      status: "sent",
      dedupeKey: emailDedupeKey,
      providerMessageId: result.providerMessageId,
      scheduledFor: input.scheduledFor ?? null,
      sentAt: now,
    });
    await writeSafe(deps, {
      tenantId: input.tenantId,
      appointmentId: appointment.id,
      clientKey,
      event: input.event,
      channel: NOTIFICATION_CLAIM_CHANNEL,
      recipient: email,
      status: "sent",
      dedupeKey: claimKey,
      providerMessageId: result.providerMessageId,
      scheduledFor: input.scheduledFor ?? null,
      sentAt: now,
    });
    return { status: "sent", channel: "email", error: "" };
  }

  const error = result.error || "email_failed";
  await writeSafe(deps, {
    tenantId: input.tenantId,
    appointmentId: appointment.id,
    clientKey,
    event: input.event,
    channel: "email",
    recipient: email,
    status: result.skipped ? "skipped" : "failed",
    dedupeKey: emailDedupeKey,
    error,
    scheduledFor: input.scheduledFor ?? null,
  });
  await writeSafe(deps, {
    tenantId: input.tenantId,
    appointmentId: appointment.id,
    clientKey,
    event: input.event,
    channel: NOTIFICATION_CLAIM_CHANNEL,
    recipient: email,
    status: result.skipped ? "skipped" : "failed",
    dedupeKey: claimKey,
    error,
    scheduledFor: input.scheduledFor ?? null,
  });
  return {
    status: result.skipped ? "skipped" : "failed",
    channel: "email",
    error,
  };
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
