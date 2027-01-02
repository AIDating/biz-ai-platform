import { basePrisma } from "@/lib/db";

/**
 * Central notification settings for RedLine v1.1+.
 *
 * Event names, channels, reminder offsets, quiet hours, and template names live
 * here so later PRs can change defaults without a migration. Per-tenant values
 * are stored as JSON on Integration.channel = "notifications".
 */

export const NOTIFICATION_INTEGRATION_CHANNEL = "notifications";

export const NOTIFICATION_EVENTS = [
  "created",
  "confirmed",
  "reminder_24h",
  "reminder_2h",
  "cancelled",
] as const;

export type NotificationEvent = (typeof NOTIFICATION_EVENTS)[number];

export const NOTIFICATION_CHANNELS = ["whatsapp", "sms", "email", "none"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_STATUSES = ["pending", "sent", "failed", "skipped", "opted_out"] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export const NOTIFICATION_LANGUAGES = ["ro", "en"] as const;
export type NotificationLanguage = (typeof NOTIFICATION_LANGUAGES)[number];

export const CHANNEL_ORDER_PRESETS = {
  whatsapp_sms: ["whatsapp", "sms"],
  whatsapp: ["whatsapp"],
  sms: ["sms"],
} as const;

export type ChannelOrderPreset = keyof typeof CHANNEL_ORDER_PRESETS;

export const DEFAULT_CHANNEL_ORDER: NotificationChannel[] = ["whatsapp", "sms"];

export const DEFAULT_REMINDER_OFFSETS_MINUTES = {
  reminder_24h: 24 * 60,
  reminder_2h: 2 * 60,
} as const;

/** Half-window around each reminder offset so a 30-minute cron still catches the slot. */
export const DEFAULT_REMINDER_WINDOW_SLACK_MINUTES = 30;

/** After quiet hours, still send a missed reminder for this long past the primary window. */
export const DEFAULT_REMINDER_CATCHUP_MINUTES = 12 * 60;

/** Do not send a late 2h reminder once the appointment is this close. */
export const MIN_REMINDER_2H_CATCHUP_REMAINING_MINUTES = 45;

export const NOTIFICATION_CLAIM_CHANNEL = "claim";
export const NOTIFICATION_EMAIL_CLAIM_CHANNEL = "email-claim";
export const NOTIFICATION_CLAIM_STALE_MS = 2 * 60_000;

export const DEFAULT_QUIET_HOURS = {
  enabled: true,
  start: "21:00",
  end: "08:00",
} as const;

export const DEFAULT_TEMPLATE_NAMES: Record<NotificationEvent, string> = {
  created: "",
  confirmed: "",
  reminder_24h: "",
  reminder_2h: "",
  cancelled: "",
};

export const REMINDER_EVENTS: NotificationEvent[] = ["reminder_24h", "reminder_2h"];

export const URGENT_EVENTS: NotificationEvent[] = ["created", "confirmed", "cancelled"];

export type QuietHoursSettings = {
  enabled: boolean;
  start: string;
  end: string;
};

export type TenantNotificationSettings = {
  enabled: boolean;
  events: Record<NotificationEvent, boolean>;
  channelOrder: NotificationChannel[];
  language: NotificationLanguage;
  quietHours: QuietHoursSettings;
  templateNames: Record<NotificationEvent, string>;
  smsSender: string;
  smsMessagingServiceSid: string;
  skipRemindersForBlocked: boolean;
  /** When true, appointment emails go to the client in addition to WhatsApp/SMS. */
  emailEnabled: boolean;
  reminderOffsetsMinutes: {
    reminder_24h: number;
    reminder_2h: number;
  };
};

export const DEFAULT_NOTIFICATION_SETTINGS: TenantNotificationSettings = {
  enabled: true,
  events: {
    created: true,
    confirmed: true,
    reminder_24h: true,
    reminder_2h: true,
    cancelled: true,
  },
  channelOrder: [...DEFAULT_CHANNEL_ORDER],
  language: "ro",
  quietHours: { ...DEFAULT_QUIET_HOURS },
  templateNames: { ...DEFAULT_TEMPLATE_NAMES },
  smsSender: "",
  smsMessagingServiceSid: "",
  skipRemindersForBlocked: true,
  emailEnabled: true,
  reminderOffsetsMinutes: { ...DEFAULT_REMINDER_OFFSETS_MINUTES },
};

export function isNotificationEvent(value: unknown): value is NotificationEvent {
  return typeof value === "string" && (NOTIFICATION_EVENTS as readonly string[]).includes(value);
}

export function isReminderEvent(event: string): boolean {
  return (REMINDER_EVENTS as readonly string[]).includes(event);
}

export function normalizeNotificationLanguage(value: unknown): NotificationLanguage {
  return value === "en" ? "en" : "ro";
}

export function normalizeChannelOrder(value: unknown): NotificationChannel[] {
  const raw = Array.isArray(value) ? value : [];
  const allowed = raw.filter((item): item is NotificationChannel => item === "whatsapp" || item === "sms");
  const unique = [...new Set(allowed)];
  return unique.length > 0 ? unique : [...DEFAULT_CHANNEL_ORDER];
}

export function channelOrderPreset(order: readonly string[]): ChannelOrderPreset {
  if (order.length === 1 && order[0] === "whatsapp") return "whatsapp";
  if (order.length === 1 && order[0] === "sms") return "sms";
  return "whatsapp_sms";
}

function clip(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

function parseTime(value: unknown, fallback: string): string {
  const text = String(value ?? "").trim();
  return /^\d{2}:\d{2}$/.test(text) ? text : fallback;
}

function parseOffset(value: unknown, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 15 || n > 7 * 24 * 60) return fallback;
  return Math.round(n);
}

export function parseNotificationSettings(raw: unknown): TenantNotificationSettings {
  const source =
    raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const eventsRaw =
    source.events && typeof source.events === "object" && !Array.isArray(source.events)
      ? (source.events as Record<string, unknown>)
      : {};
  const templatesRaw =
    source.templateNames && typeof source.templateNames === "object" && !Array.isArray(source.templateNames)
      ? (source.templateNames as Record<string, unknown>)
      : {};
  const quietRaw =
    source.quietHours && typeof source.quietHours === "object" && !Array.isArray(source.quietHours)
      ? (source.quietHours as Record<string, unknown>)
      : {};
  const offsetsRaw =
    source.reminderOffsetsMinutes &&
    typeof source.reminderOffsetsMinutes === "object" &&
    !Array.isArray(source.reminderOffsetsMinutes)
      ? (source.reminderOffsetsMinutes as Record<string, unknown>)
      : {};

  const events = { ...DEFAULT_NOTIFICATION_SETTINGS.events };
  for (const event of NOTIFICATION_EVENTS) {
    if (typeof eventsRaw[event] === "boolean") events[event] = eventsRaw[event];
  }

  const templateNames = { ...DEFAULT_TEMPLATE_NAMES };
  for (const event of NOTIFICATION_EVENTS) {
    templateNames[event] = clip(templatesRaw[event], 80);
  }

  return {
    enabled: source.enabled !== false,
    events,
    channelOrder: normalizeChannelOrder(source.channelOrder),
    language: normalizeNotificationLanguage(source.language),
    quietHours: {
      enabled: quietRaw.enabled !== false,
      start: parseTime(quietRaw.start, DEFAULT_QUIET_HOURS.start),
      end: parseTime(quietRaw.end, DEFAULT_QUIET_HOURS.end),
    },
    templateNames,
    smsSender: clip(source.smsSender, 32),
    smsMessagingServiceSid: clip(source.smsMessagingServiceSid, 40),
    skipRemindersForBlocked: source.skipRemindersForBlocked !== false,
    emailEnabled: source.emailEnabled !== false,
    reminderOffsetsMinutes: {
      reminder_24h: parseOffset(offsetsRaw.reminder_24h, DEFAULT_REMINDER_OFFSETS_MINUTES.reminder_24h),
      reminder_2h: parseOffset(offsetsRaw.reminder_2h, DEFAULT_REMINDER_OFFSETS_MINUTES.reminder_2h),
    },
  };
}

export function serializeNotificationSettings(settings: TenantNotificationSettings): string {
  return JSON.stringify(parseNotificationSettings(settings));
}

export async function loadTenantNotificationSettings(tenantId: string): Promise<TenantNotificationSettings> {
  const row = await basePrisma.integration.findFirst({
    where: { tenantId, channel: NOTIFICATION_INTEGRATION_CHANNEL },
  });
  if (!row) return parseNotificationSettings({});
  try {
    return parseNotificationSettings(JSON.parse(row.configJson || "{}"));
  } catch {
    return parseNotificationSettings({});
  }
}

export async function saveTenantNotificationSettings(
  tenantId: string,
  settings: TenantNotificationSettings,
): Promise<TenantNotificationSettings> {
  const parsed = parseNotificationSettings(settings);
  const configJson = serializeNotificationSettings(parsed);
  const existing = await basePrisma.integration.findFirst({
    where: { tenantId, channel: NOTIFICATION_INTEGRATION_CHANNEL },
  });
  if (existing) {
    await basePrisma.integration.updateMany({
      where: { id: existing.id, tenantId },
      data: { configJson, enabled: parsed.enabled },
    });
  } else {
    await basePrisma.integration.create({
      data: {
        tenantId,
        channel: NOTIFICATION_INTEGRATION_CHANNEL,
        configJson,
        enabled: parsed.enabled,
      },
    });
  }
  return parsed;
}

export function buildDedupeKey(input: {
  appointmentId: string;
  event: string;
  startsAt: Date | string;
  channel: string;
  cycle?: number;
}): string {
  const startsAtISO = input.startsAt instanceof Date ? input.startsAt.toISOString() : new Date(input.startsAt).toISOString();
  const base = `${input.appointmentId}:${input.event}:${startsAtISO}:${input.channel}`;
  return input.cycle && input.cycle > 0 ? `${base}:c${input.cycle}` : base;
}

export function dedupeKeyMatchesCycle(dedupeKey: string, cycle: number): boolean {
  const match = /:c(\d+)$/.exec(dedupeKey);
  if (cycle > 0) return match?.[1] === String(cycle);
  return !match;
}

export function eventDedupePrefix(input: { appointmentId: string; event: string; startsAt: Date | string }): string {
  const startsAtISO = input.startsAt instanceof Date ? input.startsAt.toISOString() : new Date(input.startsAt).toISOString();
  return `${input.appointmentId}:${input.event}:${startsAtISO}:`;
}
