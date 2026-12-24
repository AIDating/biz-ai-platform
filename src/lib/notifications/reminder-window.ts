import {
  DEFAULT_REMINDER_CATCHUP_MINUTES,
  DEFAULT_REMINDER_WINDOW_SLACK_MINUTES,
  MIN_REMINDER_2H_CATCHUP_REMAINING_MINUTES,
  type NotificationEvent,
  type TenantNotificationSettings,
} from "@/lib/notifications/config";

export const REMINDER_SCAN_STATUSES_EXCLUDED = ["cancelled", "no_show", "completed"] as const;

export function reminderWindow(
  now: Date,
  offsetMinutes: number,
  slackMinutes = DEFAULT_REMINDER_WINDOW_SLACK_MINUTES,
): { from: Date; to: Date } {
  const offsetMs = offsetMinutes * 60_000;
  const slackMs = slackMinutes * 60_000;
  return {
    from: new Date(now.getTime() + offsetMs - slackMs),
    to: new Date(now.getTime() + offsetMs + slackMs),
  };
}

export function reminderEventForStart(
  startsAt: Date,
  now: Date,
  settings: Pick<TenantNotificationSettings, "reminderOffsetsMinutes">,
  slackMinutes = DEFAULT_REMINDER_WINDOW_SLACK_MINUTES,
  catchupMinutes = DEFAULT_REMINDER_CATCHUP_MINUTES,
): NotificationEvent | null {
  const deltaMin = (startsAt.getTime() - now.getTime()) / 60_000;
  if (deltaMin <= 0) return null;

  const offset2h = settings.reminderOffsetsMinutes.reminder_2h;
  const offset24h = settings.reminderOffsetsMinutes.reminder_24h;
  const inPrimary = (offset: number) => Math.abs(deltaMin - offset) <= slackMinutes;
  const inCatchup2h =
    deltaMin < offset2h - slackMinutes && deltaMin >= MIN_REMINDER_2H_CATCHUP_REMAINING_MINUTES;
  const inCatchup24h =
    deltaMin < offset24h - slackMinutes &&
    deltaMin >= offset24h - slackMinutes - catchupMinutes &&
    deltaMin > offset2h + slackMinutes;

  if (inPrimary(offset2h) || inCatchup2h) return "reminder_2h";
  if (inPrimary(offset24h) || inCatchup24h) return "reminder_24h";
  return null;
}

export function reminderScanRange(
  now: Date,
  settings: Pick<TenantNotificationSettings, "events" | "reminderOffsetsMinutes">,
  slackMinutes = DEFAULT_REMINDER_WINDOW_SLACK_MINUTES,
  catchupMinutes = DEFAULT_REMINDER_CATCHUP_MINUTES,
): { from: Date; to: Date } | null {
  let fromMs = Number.POSITIVE_INFINITY;
  let toMs = Number.NEGATIVE_INFINITY;

  if (settings.events.reminder_2h) {
    const window = reminderWindow(now, settings.reminderOffsetsMinutes.reminder_2h, slackMinutes);
    fromMs = Math.min(fromMs, now.getTime() + MIN_REMINDER_2H_CATCHUP_REMAINING_MINUTES * 60_000);
    toMs = Math.max(toMs, window.to.getTime());
  }
  if (settings.events.reminder_24h) {
    const offset = settings.reminderOffsetsMinutes.reminder_24h;
    const window = reminderWindow(now, offset, slackMinutes);
    fromMs = Math.min(fromMs, now.getTime() + (offset - slackMinutes - catchupMinutes) * 60_000);
    toMs = Math.max(toMs, window.to.getTime());
  }

  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return null;
  return { from: new Date(fromMs), to: new Date(toMs) };
}

export function isReminderEligibleStatus(status: string): boolean {
  return !(REMINDER_SCAN_STATUSES_EXCLUDED as readonly string[]).includes(status);
}
