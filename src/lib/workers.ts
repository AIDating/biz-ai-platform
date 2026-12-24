import { effectiveBusyUntil, statusBlocksSlot } from "@/lib/appointments";
import { basePrisma } from "@/lib/db";
import { appointmentClashWhere, nextWorkerPosition, normalizeWorkerRole, weekForWorker } from "@/lib/booking-plan";
import { rangesOverlap } from "@/lib/slots";
import { stayWithinOpenings } from "@/lib/stay";

/**
 * Worker settings (name, role, weekly hours, day off) and appointment assignment.
 *
 * Every function takes the tenantId explicitly and filters on it, the same way
 * src/lib/booking.ts does, because tenantDb() blocks the single-row mutations
 * (update / delete) that these forms need.
 */

/** A shop rarely has more than a handful of people taking bookings. */
export const MAX_WORKERS = 20;

export const DEFAULT_WORKER_START_MIN = 9 * 60;
export const DEFAULT_WORKER_END_MIN = 17 * 60;

export type WorkerHoursInput = {
  dayOfWeek: number;
  /** false keeps the day off: the worker takes no bookings that weekday. */
  enabled: boolean;
  startMin: number;
  endMin: number;
};

export type WorkerInput = {
  customName: string;
  /** A predefined role key, or a custom label of 1–60 characters. */
  role: string;
  hours: WorkerHoursInput[];
};

export type WorkerRow = {
  id: string;
  position: number;
  customName: string;
  role: string;
  hours: WorkerHoursInput[];
};

export type WorkerWriteResult =
  | { ok: true; worker: WorkerRow }
  | { ok: false; error: "limit" | "invalid" | "missing" };

function sortHours(hours: WorkerHoursInput[]) {
  return [...hours].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
}

function toRow(worker: {
  id: string;
  position: number;
  customName: string;
  role: string;
  hours: { dayOfWeek: number; enabled: boolean; startMin: number; endMin: number }[];
}): WorkerRow {
  return {
    id: worker.id,
    position: worker.position,
    customName: worker.customName,
    role: worker.role,
    hours: weekForWorker(sortHours(worker.hours)),
  };
}

/** A schedule row with end before start would generate no slots, so reject it early. */
export function hoursAreValid(hours: WorkerHoursInput[]) {
  if (hours.length !== 7) return false;
  const days = new Set<number>();
  for (const hour of hours) {
    if (!Number.isInteger(hour.dayOfWeek) || hour.dayOfWeek < 0 || hour.dayOfWeek > 6) return false;
    if (days.has(hour.dayOfWeek)) return false;
    days.add(hour.dayOfWeek);
    if (!Number.isInteger(hour.startMin) || hour.startMin < 0 || hour.startMin > 24 * 60) return false;
    if (!Number.isInteger(hour.endMin) || hour.endMin < 0 || hour.endMin > 24 * 60) return false;
    if (hour.enabled && hour.endMin <= hour.startMin) return false;
  }
  return true;
}

export async function listWorkers(tenantId: string): Promise<WorkerRow[]> {
  const rows = await basePrisma.worker.findMany({
    where: { tenantId },
    include: { hours: true },
    orderBy: { position: "asc" },
  });
  return rows.map(toRow);
}

export async function getWorker(tenantId: string, workerId: string): Promise<WorkerRow | null> {
  const row = await basePrisma.worker.findFirst({
    where: { id: workerId, tenantId },
    include: { hours: true },
  });
  return row ? toRow(row) : null;
}

export async function createWorker(tenantId: string, input: WorkerInput): Promise<WorkerWriteResult> {
  if (!tenantId) return { ok: false, error: "missing" };
  const role = normalizeWorkerRole(input.role);
  if (!role || !hoursAreValid(input.hours)) return { ok: false, error: "invalid" };
  const existing = await basePrisma.worker.findMany({ where: { tenantId }, select: { position: true } });
  if (existing.length >= MAX_WORKERS) return { ok: false, error: "limit" };
  const position = nextWorkerPosition(existing.map((item) => item.position));

  const created = await basePrisma.$transaction(async (tx) => {
    const worker = await tx.worker.create({
      data: {
        tenantId,
        position,
        customName: input.customName.trim().slice(0, 60),
        role,
      },
    });
    for (const hour of input.hours) {
      await tx.workerHours.create({
        data: {
          tenantId,
          workerId: worker.id,
          dayOfWeek: hour.dayOfWeek,
          enabled: hour.enabled,
          startMin: hour.startMin,
          endMin: hour.endMin,
        },
      });
    }
    return worker;
  });

  const row = await getWorker(tenantId, created.id);
  return row ? { ok: true, worker: row } : { ok: false, error: "missing" };
}

export async function updateWorker(
  tenantId: string,
  workerId: string,
  input: WorkerInput,
): Promise<WorkerWriteResult> {
  if (!tenantId) return { ok: false, error: "missing" };
  const role = normalizeWorkerRole(input.role);
  if (!role || !hoursAreValid(input.hours)) return { ok: false, error: "invalid" };
  const current = await basePrisma.worker.findFirst({ where: { id: workerId, tenantId } });
  if (!current) return { ok: false, error: "missing" };

  await basePrisma.$transaction(async (tx) => {
    await tx.worker.updateMany({
      where: { id: workerId, tenantId },
      data: { customName: input.customName.trim().slice(0, 60), role },
    });
    await tx.workerHours.deleteMany({ where: { workerId, tenantId } });
    for (const hour of input.hours) {
      await tx.workerHours.create({
        data: {
          tenantId,
          workerId,
          dayOfWeek: hour.dayOfWeek,
          enabled: hour.enabled,
          startMin: hour.startMin,
          endMin: hour.endMin,
        },
      });
    }
  });

  const row = await getWorker(tenantId, workerId);
  return row ? { ok: true, worker: row } : { ok: false, error: "missing" };
}

/**
 * Removing a worker keeps the bookings: Appointment.worker is SetNull, so the
 * appointments fall back to the business-wide slot instead of disappearing.
 */
export async function deleteWorker(tenantId: string, workerId: string) {
  if (!tenantId) return false;
  const result = await basePrisma.worker.deleteMany({ where: { id: workerId, tenantId } });
  return result.count > 0;
}

export type AssignResult = { ok: true } | { ok: false; error: "conflict" | "missing" | "hours" };

/**
 * Puts one appointment on a worker, or clears it with workerId = null.
 * The lock is the same tenant lock bookStay uses, so a booking and an
 * assignment cannot take the same worker at the same time.
 * The worker must be open for the whole stay, check-in through check-out.
 */
export async function assignAppointmentWorker(
  tenantId: string,
  appointmentId: string,
  workerId: string | null,
): Promise<AssignResult> {
  if (!tenantId) return { ok: false, error: "missing" };
  return basePrisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${tenantId}), 0)`;
    const current = await tx.appointment.findFirst({ where: { id: appointmentId, tenantId } });
    if (!current || !statusBlocksSlot(current.status)) return { ok: false as const, error: "missing" as const };
    const currentBusyUntil = effectiveBusyUntil(current);
    if (workerId) {
      const worker = await tx.worker.findFirst({
        where: { id: workerId, tenantId },
        include: { hours: true },
      });
      if (!worker) return { ok: false as const, error: "missing" as const };
      const agent = await tx.agentProfile.findFirst({ where: { tenantId }, select: { timezone: true } });
      if (!agent) return { ok: false as const, error: "missing" as const };
      const fits = stayWithinOpenings({
        startsAt: current.startsAt,
        endsAt: current.endsAt,
        timezone: agent.timezone,
        openings: weekForWorker(worker.hours),
      });
      if (!fits) return { ok: false as const, error: "hours" as const };
      if (workerId !== current.workerId) {
        const clash = await tx.appointment.findFirst({
          where: appointmentClashWhere({
            tenantId,
            startsAt: current.startsAt,
            endsAt: current.endsAt,
            busyUntil: currentBusyUntil,
            ignoreId: current.id,
            workerId,
          }),
          select: { id: true, startsAt: true, endsAt: true, busyUntil: true },
        });
        if (clash && rangesOverlap(current.startsAt, currentBusyUntil, clash.startsAt, effectiveBusyUntil(clash))) {
          return { ok: false as const, error: "conflict" as const };
        }
      }
    }
    await tx.appointment.updateMany({
      where: { id: appointmentId, tenantId },
      data: { workerId: workerId || null },
    });
    return { ok: true as const };
  });
}
