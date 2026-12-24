import { basePrisma } from "@/lib/db";
import {
  DEFAULT_REMINDER_WINDOW_SLACK_MINUTES,
  isReminderEvent,
  loadTenantNotificationSettings,
  type NotificationEvent,
  type TenantNotificationSettings,
} from "@/lib/notifications/config";
import { dispatchNotification, type DispatchDeps, type DispatchResult } from "@/lib/notifications/dispatch";

export const REMINDER_SCAN_STATUSES_EXCLUDED = ["cancelled", "no_show", "completed"] as const;

export type ReminderCandidate = {
  id: string;
  tenantId: string;
  startsAt: Date;
  status: string;
};

export type ReminderScanSummary = {
  scanned: number;
  sent: number;
  skipped: number;
  failed: number;
};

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
): NotificationEvent | null {
  const deltaMin = (startsAt.getTime() - now.getTime()) / 60_000;
  const match = (offset: number) => Math.abs(deltaMin - offset) <= slackMinutes;
  if (match(settings.reminderOffsetsMinutes.reminder_2h)) return "reminder_2h";
  if (match(settings.reminderOffsetsMinutes.reminder_24h)) return "reminder_24h";
  return null;
}

export function isReminderEligibleStatus(status: string): boolean {
  return !(REMINDER_SCAN_STATUSES_EXCLUDED as readonly string[]).includes(status);
}

function tally(summary: ReminderScanSummary, result: DispatchResult) {
  if (result.status === "sent") summary.sent += 1;
  else if (result.status === "failed") summary.failed += 1;
  else summary.skipped += 1;
}

export async function scanAndDispatchReminders(input?: {
  now?: Date;
  tenantId?: string;
  deps?: DispatchDeps;
}): Promise<ReminderScanSummary> {
  const now = input?.now ?? new Date();
  const summary: ReminderScanSummary = { scanned: 0, sent: 0, skipped: 0, failed: 0 };

  const tenants = input?.tenantId
    ? [{ id: input.tenantId }]
    : await basePrisma.tenant.findMany({ select: { id: true } });

  for (const tenant of tenants) {
    const settings = await loadTenantNotificationSettings(tenant.id);
    if (!settings.enabled) continue;

    const windows = (["reminder_24h", "reminder_2h"] as const)
      .filter((event) => settings.events[event])
      .map((event) => ({
        event,
        ...reminderWindow(now, settings.reminderOffsetsMinutes[event]),
      }));
    if (windows.length === 0) continue;

    const from = new Date(Math.min(...windows.map((window) => window.from.getTime())));
    const to = new Date(Math.max(...windows.map((window) => window.to.getTime())));
    const appointments = await basePrisma.appointment.findMany({
      where: {
        tenantId: tenant.id,
        startsAt: { gte: from, lte: to },
        status: { notIn: [...REMINDER_SCAN_STATUSES_EXCLUDED] },
      },
      select: { id: true, tenantId: true, startsAt: true, status: true },
    });

    for (const appointment of appointments) {
      const event = reminderEventForStart(appointment.startsAt, now, settings);
      if (!event || !isReminderEvent(event) || !settings.events[event]) continue;
      summary.scanned += 1;
      const result = await dispatchNotification(
        {
          tenantId: tenant.id,
          appointmentId: appointment.id,
          event,
          scheduledFor: appointment.startsAt,
        },
        { ...input?.deps, now },
      );
      tally(summary, result);
    }
  }

  return summary;
}
