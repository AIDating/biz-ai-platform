import { Prisma } from "@prisma/client";
import { basePrisma } from "@/lib/db";
import { TenantScopeError } from "@/lib/tenant-db";
import { appointmentClashWhere, weekForWorker } from "@/lib/booking-plan";
import { getAvailableSlots, rangesOverlap } from "@/lib/slots";
import {
  endsAtFromMinutes,
  isAllowedDuration,
  isKeptLegacyMinutes,
  readStayRequest,
  stayDayCount,
  stayWithinOpenings,
  type OpeningWindow,
} from "@/lib/stay";

export class BookingConflictError extends Error {
  constructor() {
    super("That time is already booked.");
    this.name = "BookingConflictError";
  }
}

export class SlotUnavailableError extends Error {
  constructor() {
    super("That time is outside the available slots.");
    this.name = "SlotUnavailableError";
  }
}

export type BookingDraft = {
  startsAt: Date;
  endsAt: Date;
  clientName: string;
  clientPhone?: string;
  clientEmail?: string;
  service?: string;
  notes?: string;
  visitorId?: string | null;
  source?: string;
  status?: string;
  workerId?: string | null;
};

function assertRange(startsAt: Date, endsAt: Date, timeZone?: string, keepLegacyDuration = false) {
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt.getTime() <= startsAt.getTime()) {
    throw new SlotUnavailableError();
  }
  if (timeZone && stayDayCount(startsAt, endsAt, timeZone) != null) return;
  const minutes = (endsAt.getTime() - startsAt.getTime()) / 60_000;
  if (keepLegacyDuration) {
    if (!isKeptLegacyMinutes(minutes) && !isAllowedDuration(minutes)) throw new SlotUnavailableError();
    return;
  }
  if (!isAllowedDuration(minutes)) throw new SlotUnavailableError();
}

function isUniqueConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

async function assertFree(
  tenantId: string,
  startsAt: Date,
  endsAt: Date,
  ignoreId?: string,
  workerId?: string | null,
) {
  const clash = await basePrisma.appointment.findFirst({
    where: appointmentClashWhere({ tenantId, startsAt, endsAt, ignoreId, workerId }),
    select: { id: true, startsAt: true, endsAt: true },
  });
  if (clash && rangesOverlap(startsAt, endsAt, clash.startsAt, clash.endsAt)) {
    throw new BookingConflictError();
  }
}

export async function bookAppointment(tenantId: string, input: BookingDraft, timeZone?: string) {
  if (!tenantId) throw new TenantScopeError("A tenant id is required.");
  assertRange(input.startsAt, input.endsAt, timeZone);
  const name = input.clientName.trim();
  if (!name) throw new SlotUnavailableError();

  try {
    return await basePrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${tenantId}), 0)`;
      const clash = await tx.appointment.findFirst({
        where: appointmentClashWhere({
          tenantId,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          workerId: input.workerId,
        }),
        select: { id: true },
      });
      if (clash) throw new BookingConflictError();
      return tx.appointment.create({
        data: {
          tenantId,
          visitorId: input.visitorId ?? null,
          workerId: input.workerId || null,
          clientName: name.slice(0, 80),
          clientPhone: (input.clientPhone ?? "").slice(0, 40),
          clientEmail: (input.clientEmail ?? "").slice(0, 120),
          service: (input.service ?? "").slice(0, 80),
          notes: (input.notes ?? "").slice(0, 500),
          source: input.source ?? "dashboard",
          status: input.status ?? "booked",
          startsAt: input.startsAt,
          endsAt: input.endsAt,
        },
      });
    });
  } catch (error) {
    if (error instanceof BookingConflictError) throw error;
    if (isUniqueConflict(error)) throw new BookingConflictError();
    throw error;
  }
}

export async function bookAvailableSlot(
  tenantId: string,
  input: BookingDraft & { ignoreAppointmentId?: string; allowPast?: boolean },
) {
  const slots = await getAvailableSlots(tenantId, {
    from: new Date(input.startsAt.getTime() - 60_000),
    to: new Date(input.startsAt.getTime() + 36 * 60 * 60 * 1000),
    ignoreAppointmentId: input.ignoreAppointmentId,
    now: input.allowPast ? new Date(0) : new Date(),
    workerId: input.workerId || undefined,
  });
  const match = slots.find((slot) => slot.startsAt.getTime() === input.startsAt.getTime());
  if (!match) throw new SlotUnavailableError();
  if (input.ignoreAppointmentId) {
    const moved = await moveAppointment(tenantId, input.ignoreAppointmentId, {
      ...input,
      endsAt: match.endsAt,
    });
    if (!moved) throw new SlotUnavailableError();
    return moved;
  }
  return bookAppointment(tenantId, { ...input, endsAt: match.endsAt });
}

async function openingsForStay(tenantId: string, workerId?: string | null): Promise<{
  timezone: string;
  openings: OpeningWindow[];
} | null> {
  const agent = await basePrisma.agentProfile.findFirst({ where: { tenantId } });
  if (!agent) return null;
  if (workerId) {
    const worker = await basePrisma.worker.findFirst({
      where: { id: workerId, tenantId },
      include: { hours: true },
    });
    if (!worker) return null;
    return { timezone: agent.timezone, openings: weekForWorker(worker.hours) };
  }
  const rules = await basePrisma.availabilityRule.findMany({ where: { tenantId } });
  return { timezone: agent.timezone, openings: rules };
}

/** Book or move a visit of any allowed length, including a 24-hour day or a 1–7 day stay. */
export async function bookStay(
  tenantId: string,
  input: BookingDraft & { ignoreAppointmentId?: string; allowPast?: boolean; keepLegacyDuration?: boolean },
) {
  if (!tenantId) throw new TenantScopeError("A tenant id is required.");
  if (!input.allowPast && input.startsAt.getTime() <= Date.now()) throw new SlotUnavailableError();
  let workerId = input.workerId || null;
  if (input.ignoreAppointmentId && !workerId) {
    const current = await basePrisma.appointment.findFirst({
      where: { id: input.ignoreAppointmentId, tenantId },
      select: { workerId: true },
    });
    workerId = current?.workerId ?? null;
  }
  const schedule = await openingsForStay(tenantId, workerId);
  if (!schedule) throw new SlotUnavailableError();
  assertRange(input.startsAt, input.endsAt, schedule.timezone, input.keepLegacyDuration);
  const fits = stayWithinOpenings({
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    timezone: schedule.timezone,
    openings: schedule.openings,
    minMinutes: input.keepLegacyDuration ? 1 : undefined,
  });
  if (!fits) throw new SlotUnavailableError();
  if (input.ignoreAppointmentId) {
    const moved = await moveAppointment(
      tenantId,
      input.ignoreAppointmentId,
      { ...input, workerId },
      schedule.timezone,
      { keepLegacyDuration: input.keepLegacyDuration },
    );
    if (!moved) throw new SlotUnavailableError();
    return moved;
  }
  return bookAppointment(tenantId, { ...input, workerId }, schedule.timezone);
}

/**
 * Grid bookings omit a length and keep the slot from list_slots.
 * stayDays (1–7) or durationMinutes (10–10080) books that length from startsAt.
 */
export async function bookRequestedSlot(
  tenantId: string,
  input: BookingDraft & {
    ignoreAppointmentId?: string;
    allowPast?: boolean;
    durationMinutes?: unknown;
    stayDays?: unknown;
    preserveMinutes?: number;
  },
) {
  const request = readStayRequest({ durationMinutes: input.durationMinutes, stayDays: input.stayDays });
  if (request.kind === "invalid") throw new SlotUnavailableError();
  if (request.kind === "minutes" || input.preserveMinutes != null) {
    const minutes = request.kind === "minutes" ? request.minutes : input.preserveMinutes;
    if (minutes == null || !isAllowedDuration(minutes)) throw new SlotUnavailableError();
    const agent = await basePrisma.agentProfile.findFirst({
      where: { tenantId },
      select: { timezone: true },
    });
    if (!agent) throw new SlotUnavailableError();
    return bookStay(tenantId, { ...input, endsAt: endsAtFromMinutes(input.startsAt, minutes, agent.timezone) });
  }
  return bookAvailableSlot(tenantId, input);
}

export async function moveAppointment(
  tenantId: string,
  id: string,
  input: BookingDraft,
  timeZone?: string,
  options?: { keepLegacyDuration?: boolean },
) {
  if (!tenantId) throw new TenantScopeError("A tenant id is required.");
  assertRange(input.startsAt, input.endsAt, timeZone, options?.keepLegacyDuration);
  try {
    return await basePrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${tenantId}), 0)`;
      const current = await tx.appointment.findFirst({ where: { id, tenantId } });
      if (!current || current.status === "cancelled") return null;
      const clash = await tx.appointment.findFirst({
        where: appointmentClashWhere({
          tenantId,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          ignoreId: id,
          workerId: input.workerId ?? current.workerId,
        }),
        select: { id: true },
      });
      if (clash) throw new BookingConflictError();
      await tx.appointment.updateMany({
        where: { id, tenantId },
        data: {
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          clientName: input.clientName.trim().slice(0, 80),
          clientPhone: (input.clientPhone ?? current.clientPhone).slice(0, 40),
          clientEmail: (input.clientEmail ?? current.clientEmail).slice(0, 120),
          service: (input.service ?? current.service).slice(0, 80),
          notes: (input.notes ?? current.notes).slice(0, 500),
        },
      });
      return tx.appointment.findFirst({ where: { id, tenantId } });
    });
  } catch (error) {
    if (error instanceof BookingConflictError) throw error;
    if (isUniqueConflict(error)) throw new BookingConflictError();
    throw error;
  }
}

export async function setAppointmentStatus(
  tenantId: string,
  id: string,
  status: "booked" | "cancelled" | "completed",
) {
  if (!tenantId) throw new TenantScopeError("A tenant id is required.");
  if (status === "booked") {
    const current = await basePrisma.appointment.findFirst({ where: { id, tenantId } });
    if (!current) return null;
    await assertFree(tenantId, current.startsAt, current.endsAt, id, current.workerId);
  }
  const result = await basePrisma.appointment.updateMany({
    where: { id, tenantId },
    data: { status },
  });
  if (result.count === 0) return null;
  return basePrisma.appointment.findFirst({ where: { id, tenantId } });
}
