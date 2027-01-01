import { Prisma } from "@prisma/client";
import {
  busyWindowOverlapWhere,
  canTransitionAppointmentStatus,
  effectiveBusyUntil,
  findClashingAppointment,
  findServiceBufferMinutes,
  formatConflictTimeRange,
  NON_BLOCKING_APPOINTMENT_STATUSES,
  normalizeAppointmentStatus,
  normalizePaymentStatus,
  resolveAppointmentBuffer,
  statusBlocksSlot,
  statusReopensSlot,
  type AppointmentPaymentStatus,
  type AppointmentStatus,
  type ConflictDetails,
} from "@/lib/appointments";
import { assertSelfServiceClientAllowed } from "@/lib/clients";
import { basePrisma } from "@/lib/db";
import { onAppointmentCreated, onAppointmentMoved, onAppointmentStatusChanged } from "@/lib/notifications/hooks";
import { TenantScopeError } from "@/lib/tenant-db";
import {
  appointmentClashWhere,
  findAvailableWorkersForRange,
  weekForWorker,
  workerDisplayName,
} from "@/lib/booking-plan";
import { parseServices } from "@/lib/services";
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

export class ClientBlockedError extends Error {
  constructor() {
    super("This client is blocked from self-service booking.");
    this.name = "ClientBlockedError";
  }
}

export function isClientBlockedError(error: unknown): boolean {
  return error instanceof ClientBlockedError || (error instanceof Error && error.name === "ClientBlockedError");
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
  status?: AppointmentStatus;
  paymentStatus?: AppointmentPaymentStatus;
  bufferMinutes?: number | null;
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

async function resolveTenantBuffer(
  client: Pick<typeof basePrisma, "agentProfile">,
  tenantId: string,
  input: {
    startsAt: Date;
    endsAt: Date;
    service?: string;
    explicitBufferMinutes?: number | null;
    timeZone?: string;
  },
) {
  const agent = await client.agentProfile.findFirst({
    where: { tenantId },
    select: { timezone: true, defaultBufferMinutes: true, servicesJson: true },
  });
  const timeZone = input.timeZone ?? agent?.timezone ?? "UTC";
  const services = agent ? parseServices(agent.servicesJson) : [];
  const serviceBufferMinutes = findServiceBufferMinutes(services, input.service);
  return resolveAppointmentBuffer({
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    timeZone,
    defaultBufferMinutes: agent?.defaultBufferMinutes ?? 0,
    serviceBufferMinutes,
    explicitBufferMinutes: input.explicitBufferMinutes,
  });
}

export async function bookAppointment(tenantId: string, input: BookingDraft, timeZone?: string) {
  if (!tenantId) throw new TenantScopeError("A tenant id is required.");
  assertRange(input.startsAt, input.endsAt, timeZone);
  const name = input.clientName.trim();
  if (!name) throw new SlotUnavailableError();
  try {
    await assertSelfServiceClientAllowed(tenantId, {
      visitorId: input.visitorId,
      phone: input.clientPhone,
      email: input.clientEmail,
      source: input.source ?? "dashboard",
    });
  } catch (error) {
    if (error instanceof Error && error.name === "ClientBlockedError") throw new ClientBlockedError();
    throw error;
  }

  try {
    const created = await basePrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${tenantId}), 0)`;
      const { bufferMinutes, busyUntil } = await resolveTenantBuffer(tx, tenantId, {
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        service: input.service,
        explicitBufferMinutes: input.bufferMinutes,
        timeZone,
      });
      const clash = await tx.appointment.findFirst({
        where: appointmentClashWhere({
          tenantId,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          busyUntil,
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
          status: normalizeAppointmentStatus(input.status),
          paymentStatus: normalizePaymentStatus(input.paymentStatus),
          bufferMinutes,
          busyUntil,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
        },
      });
    });
    onAppointmentCreated(tenantId, created);
    return created;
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
  const agent = await basePrisma.agentProfile.findFirst({
    where: { tenantId },
    select: { defaultBufferMinutes: true, servicesJson: true },
  });
  const serviceBuffer = agent ? findServiceBufferMinutes(parseServices(agent.servicesJson), input.service) : null;
  const effectiveBuffer = input.bufferMinutes ?? serviceBuffer ?? agent?.defaultBufferMinutes ?? 0;

  const slots = await getAvailableSlots(tenantId, {
    from: new Date(input.startsAt.getTime() - 60_000),
    to: new Date(input.startsAt.getTime() + 36 * 60 * 60 * 1000),
    ignoreAppointmentId: input.ignoreAppointmentId,
    now: input.allowPast ? new Date(0) : new Date(),
    workerId: input.workerId || undefined,
    bufferMinutes: effectiveBuffer,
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
  let workerId: string | null = input.workerId !== undefined ? input.workerId || null : null;
  if (input.ignoreAppointmentId && input.workerId === undefined) {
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
    const moved = await basePrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${tenantId}), 0)`;
      const current = await tx.appointment.findFirst({ where: { id, tenantId } });
      if (!current || !statusBlocksSlot(current.status)) return null;
      const nextWorkerId = input.workerId !== undefined ? input.workerId || null : current.workerId;
      const nextService = input.service ?? current.service;
      const { bufferMinutes, busyUntil } = await resolveTenantBuffer(tx, tenantId, {
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        service: nextService,
        explicitBufferMinutes: input.bufferMinutes,
        timeZone,
      });
      const clash = await tx.appointment.findFirst({
        where: appointmentClashWhere({
          tenantId,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          busyUntil,
          ignoreId: id,
          workerId: nextWorkerId,
        }),
        select: { id: true },
      });
      if (clash) throw new BookingConflictError();
      await tx.appointment.updateMany({
        where: { id, tenantId },
        data: {
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          bufferMinutes,
          busyUntil,
          workerId: nextWorkerId,
          clientName: input.clientName.trim().slice(0, 80),
          clientPhone: (input.clientPhone ?? current.clientPhone).slice(0, 40),
          clientEmail: (input.clientEmail ?? current.clientEmail).slice(0, 120),
          service: nextService.slice(0, 80),
          notes: (input.notes ?? current.notes).slice(0, 500),
          ...(input.paymentStatus !== undefined
            ? { paymentStatus: normalizePaymentStatus(input.paymentStatus) }
            : {}),
        },
      });
      return tx.appointment.findFirst({ where: { id, tenantId } });
    });
    onAppointmentMoved(tenantId, moved);
    return moved;
  } catch (error) {
    if (error instanceof BookingConflictError) throw error;
    if (isUniqueConflict(error)) throw new BookingConflictError();
    throw error;
  }
}

export async function setAppointmentStatus(
  tenantId: string,
  id: string,
  status: AppointmentStatus,
) {
  if (!tenantId) throw new TenantScopeError("A tenant id is required.");
  try {
    const updated = await basePrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${tenantId}), 0)`;
      const current = await tx.appointment.findFirst({ where: { id, tenantId } });
      if (!current) return null;
      const previousStatus = current.status;
      if (!canTransitionAppointmentStatus(current.status, status)) return null;
      if (statusReopensSlot(current.status, status)) {
        const currentBusyUntil = effectiveBusyUntil(current);
        const clash = await tx.appointment.findFirst({
          where: appointmentClashWhere({
            tenantId,
            startsAt: current.startsAt,
            endsAt: current.endsAt,
            busyUntil: currentBusyUntil,
            ignoreId: id,
            workerId: current.workerId,
          }),
          select: { id: true, startsAt: true, endsAt: true, busyUntil: true },
        });
        if (clash && rangesOverlap(current.startsAt, currentBusyUntil, clash.startsAt, effectiveBusyUntil(clash))) {
          throw new BookingConflictError();
        }
      }
      const result = await tx.appointment.updateMany({
        where: { id, tenantId },
        data: { status },
      });
      if (result.count === 0) return null;
      const row = await tx.appointment.findFirst({ where: { id, tenantId } });
      return row ? { row, previousStatus } : null;
    });
    onAppointmentStatusChanged(tenantId, updated?.row, updated?.previousStatus);
    return updated?.row ?? null;
  } catch (error) {
    if (error instanceof BookingConflictError) throw error;
    if (isUniqueConflict(error)) throw new BookingConflictError();
    throw error;
  }
}

export async function setAppointmentPaymentStatus(
  tenantId: string,
  id: string,
  paymentStatus: AppointmentPaymentStatus,
) {
  if (!tenantId) throw new TenantScopeError("A tenant id is required.");
  const normalized = normalizePaymentStatus(paymentStatus);
  const result = await basePrisma.appointment.updateMany({
    where: { id, tenantId },
    data: { paymentStatus: normalized },
  });
  if (result.count === 0) return null;
  return basePrisma.appointment.findFirst({ where: { id, tenantId } });
}

/**
 * Inspects a failed booking / reassignment attempt to name the exact clash and
 * list every other worker available for the requested time window.
 */
export async function inspectBookingConflict(
  tenantId: string,
  input: {
    startsAt: Date;
    endsAt: Date;
    service?: string;
    workerId?: string | null;
    ignoreAppointmentId?: string;
    locale: "ro" | "en";
    reason: "conflict" | "hours";
    keepLegacyDuration?: boolean;
    /** When set, inspect the stored busy window instead of recomputing from current buffer settings. */
    busyUntil?: Date | null;
  },
): Promise<ConflictDetails> {
  const [agent, workerRows] = await Promise.all([
    basePrisma.agentProfile.findFirst({
      where: { tenantId },
      select: { timezone: true, defaultBufferMinutes: true, servicesJson: true },
    }),
    basePrisma.worker.findMany({
      where: { tenantId },
      include: { hours: true },
      orderBy: { position: "asc" },
    }),
  ]);
  const timezone = agent?.timezone ?? "Europe/Bucharest";
  const services = agent ? parseServices(agent.servicesJson) : [];
  const busyUntil =
    input.busyUntil !== undefined
      ? effectiveBusyUntil({ endsAt: input.endsAt, busyUntil: input.busyUntil })
      : resolveAppointmentBuffer({
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          timeZone: timezone,
          defaultBufferMinutes: agent?.defaultBufferMinutes ?? 0,
          serviceBufferMinutes: findServiceBufferMinutes(services, input.service),
        }).busyUntil;

  const busyRows = await basePrisma.appointment.findMany({
    where: {
      tenantId,
      status: { notIn: [...NON_BLOCKING_APPOINTMENT_STATUSES] },
      ...busyWindowOverlapWhere(input.startsAt, busyUntil),
    },
    select: {
      id: true,
      clientName: true,
      service: true,
      startsAt: true,
      endsAt: true,
      busyUntil: true,
      bufferMinutes: true,
      workerId: true,
      status: true,
    },
    orderBy: { startsAt: "asc" },
  });

  const selectedWorker = input.workerId
    ? workerRows.find((worker) => worker.id === input.workerId) ?? null
    : null;
  const workerName = selectedWorker ? workerDisplayName(selectedWorker, input.locale) : undefined;

  const clashRow =
    input.reason === "conflict"
      ? findClashingAppointment({
          busyAppointments: busyRows,
          startsAt: input.startsAt,
          busyUntil,
          workerId: input.workerId,
          ignoreAppointmentId: input.ignoreAppointmentId,
        })
      : null;

  const availableWorkers = findAvailableWorkersForRange({
    workers: workerRows.map((worker) => ({
      id: worker.id,
      position: worker.position,
      customName: worker.customName,
      role: worker.role,
      hours: worker.hours,
    })),
    busyAppointments: busyRows,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    busyUntil,
    timezone,
    locale: input.locale,
    excludeWorkerId: input.workerId,
    ignoreAppointmentId: input.ignoreAppointmentId,
    keepLegacyDuration: input.keepLegacyDuration,
  });

  return {
    reason: input.reason,
    workerName,
    clash: clashRow
      ? {
          clientName: clashRow.clientName,
          service: clashRow.service,
          ...formatConflictTimeRange(clashRow, timezone, input.locale),
        }
      : undefined,
    availableWorkers,
  };
}
