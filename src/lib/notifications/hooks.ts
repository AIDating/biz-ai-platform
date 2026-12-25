import { after } from "next/server";
import type { Appointment } from "@prisma/client";
import { dispatchNotificationSafe } from "@/lib/notifications/dispatch";

type AppointmentLike = Pick<Appointment, "id" | "status" | "startsAt">;

async function dispatchWithClaimRetry(
  tenantId: string,
  appointmentId: string,
  event: "created" | "confirmed" | "cancelled",
) {
  const first = await dispatchNotificationSafe({ tenantId, appointmentId, event });
  if (first.error === "claim_failed") {
    await dispatchNotificationSafe({ tenantId, appointmentId, event });
  }
}

function schedule(task: () => Promise<unknown>) {
  const run = () => task().catch(() => undefined);
  try {
    after(run);
  } catch {
    void run();
  }
}

/** After a booking commit. Failures never surface to the caller. */
export function onAppointmentCreated(tenantId: string, appointment: AppointmentLike | null | undefined) {
  if (!tenantId || !appointment?.id) return;
  schedule(() => dispatchWithClaimRetry(tenantId, appointment.id, "created"));
  if (appointment.status === "confirmed") {
    schedule(() => dispatchWithClaimRetry(tenantId, appointment.id, "confirmed"));
  }
}

export function onAppointmentStatusChanged(
  tenantId: string,
  appointment: AppointmentLike | null | undefined,
  previousStatus?: string,
) {
  if (!tenantId || !appointment?.id) return;
  if (appointment.status === previousStatus) return;
  if (appointment.status === "confirmed") {
    schedule(() => dispatchWithClaimRetry(tenantId, appointment.id, "confirmed"));
  }
  if (appointment.status === "cancelled") {
    schedule(() => dispatchWithClaimRetry(tenantId, appointment.id, "cancelled"));
  }
}

/**
 * Reschedules keep the same appointment id. Reminder dedupe keys include
 * startsAt, so the next cron pass can send fresh 24h / 2h reminders.
 */
export function onAppointmentMoved(tenantId: string, appointment: AppointmentLike | null | undefined) {
  if (!tenantId || !appointment?.id) return;
}
