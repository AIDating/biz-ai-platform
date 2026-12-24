import { basePrisma } from "@/lib/db";
import {
  isReminderEvent,
  loadTenantNotificationSettings,
} from "@/lib/notifications/config";
import { dispatchNotification, type DispatchDeps, type DispatchResult } from "@/lib/notifications/dispatch";
import {
  isReminderEligibleStatus,
  reminderEventForStart,
  reminderScanRange,
  reminderWindow,
  REMINDER_SCAN_STATUSES_EXCLUDED,
} from "@/lib/notifications/reminder-window";

export {
  isReminderEligibleStatus,
  reminderEventForStart,
  reminderScanRange,
  reminderWindow,
  REMINDER_SCAN_STATUSES_EXCLUDED,
};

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

    const range = reminderScanRange(now, settings);
    if (!range) continue;

    const appointments = await basePrisma.appointment.findMany({
      where: {
        tenantId: tenant.id,
        startsAt: { gte: range.from, lte: range.to },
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
