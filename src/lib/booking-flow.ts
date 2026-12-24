import {
  busyWindowOverlapWhere,
  NON_BLOCKING_APPOINTMENT_STATUSES,
  resolveListingBufferMinutes,
} from "@/lib/appointments";
import { parseServices } from "@/lib/services";
import {
  availableWorkersForDay,
  busyRangesForWorker,
  planWorkerBooking,
  weekForWorker,
  type BookingChannel,
  type WorkerOption,
  type WorkerSchedule,
} from "@/lib/booking-plan";
import { describeSlot, getAvailableSlots } from "@/lib/slots";
import { addZonedDays, parseDayKey } from "@/lib/time";
import { tenantDb } from "@/lib/tenant-db";

/**
 * Channel-agnostic booking offer. The website chat calls this.
 * Phone AI is still a dashboard placeholder: there is no telephony adapter,
 * so this module does not place or receive calls. A phone adapter should call
 * `offerBooking` with channel "phone"; the worker and slot steps are the same.
 */
export async function offerBooking(
  tenantId: string,
  input: {
    channel: BookingChannel;
    locale: "ro" | "en";
    day?: string | null;
    workerId?: string | null;
    service?: string | null;
    limit?: number;
    now?: Date;
  },
) {
  const db = tenantDb(tenantId);
  const agent = await db.agentProfile.findFirst();
  const timezone = agent?.timezone || "Europe/Bucharest";
  const slotMinutes = agent?.slotMinutes || 30;
  const bufferMinutes = resolveListingBufferMinutes({
    services: agent ? parseServices(agent.servicesJson) : [],
    defaultBufferMinutes: agent?.defaultBufferMinutes ?? 0,
    serviceName: input.service,
  });
  const now = input.now ?? new Date();
  const rows = await db.worker.findMany({
    orderBy: { position: "asc" },
    include: { hours: true },
  });
  const workers: WorkerSchedule[] = rows.map((row) => ({
    id: row.id,
    position: row.position,
    customName: row.customName,
    role: row.role,
    hours: row.hours.map((hour) => ({
      dayOfWeek: hour.dayOfWeek,
      startMin: hour.startMin,
      endMin: hour.endMin,
      enabled: hour.enabled,
    })),
  }));
  const day = input.day && parseDayKey(input.day, timezone) ? input.day : null;
  const workerId = input.workerId?.trim() ? input.workerId.trim() : null;
  let workersForDay: WorkerOption[] = [];
  if (workers.length > 0 && day) {
    const start = parseDayKey(day, timezone)!;
    const end = addZonedDays(start, 1, timezone);
    const queryEnd = bufferMinutes > 0 ? new Date(end.getTime() + bufferMinutes * 60_000) : end;
    const busyRows = await db.appointment.findMany({
      where: {
        status: { notIn: [...NON_BLOCKING_APPOINTMENT_STATUSES] },
        ...busyWindowOverlapWhere(start, queryEnd),
      },
      select: { workerId: true, startsAt: true, endsAt: true, busyUntil: true, status: true },
    });
    const busyByWorkerId: Record<string, { startsAt: Date; endsAt: Date }[]> = {};
    for (const worker of workers) {
      busyByWorkerId[worker.id] = busyRangesForWorker(worker.id, busyRows);
    }
    workersForDay = availableWorkersForDay({
      workers,
      day,
      timezone,
      slotMinutes,
      bufferMinutes,
      busyByWorkerId,
      now,
      locale: input.locale,
    });
  }
  const plan = planWorkerBooking({
    channel: input.channel,
    hasWorkers: workers.length > 0,
    day,
    workerId,
    startsAt: null,
    workersForDay,
  });
  if (plan.action === "ask_day") {
    return { plan, hasWorkers: true, needsDay: true, workers: [] as WorkerOption[], slots: [] };
  }
  if (plan.action === "choose_worker") {
    return { plan, hasWorkers: true, needsDay: false, workers: plan.workers, slots: [] };
  }
  const limit = Math.min(8, Math.max(1, input.limit ?? 4));
  const start = day ? parseDayKey(day, timezone) : null;
  const slots = await getAvailableSlots(tenantId, {
    ...(start ? { from: start, to: addZonedDays(start, 1, timezone) } : {}),
    limit,
    now,
    workerId: plan.action === "worker_slots" ? plan.workerId : undefined,
    bufferMinutes,
  });
  return {
    plan,
    hasWorkers: workers.length > 0,
    needsDay: false,
    workers: [] as WorkerOption[],
    slots: slots.map((slot) => describeSlot(slot, timezone, input.locale)),
  };
}

export function workerHoursForSave(
  rules: { dayOfWeek: number; enabled: boolean; startMin: number; endMin: number }[],
) {
  return weekForWorker(rules);
}
