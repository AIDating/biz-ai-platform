import { after } from "next/server";
import type { Appointment } from "@prisma/client";
import { dispatchNotificationSafe } from "@/lib/notifications/dispatch";

type AppointmentLike = Pick<Appointment, "id" | "status" | "startsAt">;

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
  schedule(() => dispatchNotificationSafe({ tenantId, appointmentId: appointment.id, event: "created" }));
  if (appointment.status === "confirmed") {
    schedule(() => dispatchNotificationSafe({ tenantId, appointmentId: appointment.id, event: "confirmed" }));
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
    schedule(() => dispatchNotificationSafe({ tenantId, appointmentId: appointment.id, event: "confirmed" }));
  }
  if (appointment.status === "cancelled") {
    schedule(() => dispatchNotificationSafe({ tenantId, appointmentId: appointment.id, event: "cancelled" }));
  }
}

/**
 * Reschedules keep the same appointment id. Reminder dedupe keys include
 * startsAt, so the next cron pass can send fresh 24h / 2h reminders.
 */
export function onAppointmentMoved(tenantId: string, appointment: AppointmentLike | null | undefined) {
  if (!tenantId || !appointment?.id) return;
}
