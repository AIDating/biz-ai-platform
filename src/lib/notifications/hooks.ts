import type { Appointment } from "@prisma/client";
import { dispatchNotificationSafe } from "@/lib/notifications/dispatch";

type AppointmentLike = Pick<Appointment, "id" | "status" | "startsAt">;

function fire(task: Promise<unknown>) {
  void task.catch(() => undefined);
}

/** After a booking commit. Failures never surface to the caller. */
export function onAppointmentCreated(tenantId: string, appointment: AppointmentLike | null | undefined) {
  if (!tenantId || !appointment?.id) return;
  fire(dispatchNotificationSafe({ tenantId, appointmentId: appointment.id, event: "created" }));
  if (appointment.status === "confirmed") {
    fire(dispatchNotificationSafe({ tenantId, appointmentId: appointment.id, event: "confirmed" }));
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
    fire(dispatchNotificationSafe({ tenantId, appointmentId: appointment.id, event: "confirmed" }));
  }
  if (appointment.status === "cancelled") {
    fire(dispatchNotificationSafe({ tenantId, appointmentId: appointment.id, event: "cancelled" }));
  }
}

/**
 * Reschedules keep the same appointment id. Reminder dedupe keys include
 * startsAt, so the next cron pass can send fresh 24h / 2h reminders.
 */
export function onAppointmentMoved(tenantId: string, appointment: AppointmentLike | null | undefined) {
  if (!tenantId || !appointment?.id) return;
}
