import {
  busyWindowOverlapWhere,
  effectiveBusyUntil,
  NON_BLOCKING_APPOINTMENT_STATUSES,
  resolveAppointmentBuffer,
  resolveListingBufferMinutes,
} from "@/lib/appointments";
import { parseServices } from "@/lib/services";
import { tenantDb } from "@/lib/tenant-db";
import { endsAtFromMinutes, formatDurationLabel, MAX_GRID_SLOT_MINUTES, openingEndMin } from "@/lib/stay";
import {
  minutesToTime,
  startOfZonedDay,
  addZonedDays,
  zonedParts,
  zonedWallTime,
  zonedWeekday,
  formatWhen,
  formatTime,
} from "@/lib/time";

export type Opening = {
  dayOfWeek: number;
  startMin: number;
  endMin: number;
  enabled: boolean;
};

export type Slot = {
  startsAt: Date;
  endsAt: Date;
};

export type BusyRange = {
  startsAt: Date;
  endsAt: Date;
};

export function rangesOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) {
  return aStart < bEnd && aEnd > bStart;
}

/** End of the appointment query for a listing window that stops at `to`. */
export function listingQueryEnd(to: Date, slotMinutes: number, bufferMinutes: number) {
  const slotPad = Number.isFinite(slotMinutes) && slotMinutes > 0 ? slotMinutes : 0;
  const bufferPad = Number.isFinite(bufferMinutes) && bufferMinutes > 0 ? bufferMinutes : 0;
  const pad = slotPad + bufferPad;
  return pad > 0 ? new Date(to.getTime() + pad * 60_000) : to;
}

export function generateSlots(options: {
  from: Date;
  to: Date;
  timezone: string;
  slotMinutes: number;
  /** Optional post-service buffer checked against existing busy windows (opening hours stay aligned with endsAt). */
  bufferMinutes?: number;
  openings: Opening[];
  busy: BusyRange[];
  now?: Date;
  includePast?: boolean;
}) {
  const slotMinutes = options.slotMinutes;
  if (!Number.isInteger(slotMinutes) || slotMinutes < 10 || slotMinutes > MAX_GRID_SLOT_MINUTES) return [];
  const now = options.now ?? new Date();
  const slots: Slot[] = [];
  let cursor = startOfZonedDay(options.from, options.timezone);
  const horizon = options.to;
  let guard = 0;

  while (cursor < horizon && guard < 40) {
    guard += 1;
    const parts = zonedParts(cursor, options.timezone);
    const weekday = zonedWeekday(cursor, options.timezone);
    const rule = options.openings.find((item) => item.dayOfWeek === weekday);
    const endMin = rule ? openingEndMin(rule.endMin) : 0;
    if (rule?.enabled && endMin > rule.startMin) {
      for (let minute = rule.startMin; minute + slotMinutes <= endMin; minute += slotMinutes) {
        const startsAt = zonedWallTime(
          parts.year,
          parts.month,
          parts.day,
          Math.floor(minute / 60),
          minute % 60,
          options.timezone,
        );
        const endsAt = endsAtFromMinutes(startsAt, slotMinutes, options.timezone);
        if (startsAt < options.from || startsAt >= horizon) continue;
        if (!options.includePast && startsAt <= now) continue;
        const { busyUntil } = resolveAppointmentBuffer({
          startsAt,
          endsAt,
          timeZone: options.timezone,
          defaultBufferMinutes: options.bufferMinutes ?? 0,
        });
        const overlaps = options.busy.some((busy) =>
          rangesOverlap(startsAt, busyUntil, busy.startsAt, busy.endsAt),
        );
        if (!overlaps) slots.push({ startsAt, endsAt });
      }
    }
    cursor = addZonedDays(cursor, 1, options.timezone);
  }

  return slots;
}

export function describeSlot(slot: Slot, timezone: string, locale: "ro" | "en") {
  return {
    startsAt: slot.startsAt.toISOString(),
    endsAt: slot.endsAt.toISOString(),
    label: formatWhen(slot.startsAt, timezone, locale),
    timeLabel: formatTime(slot.startsAt, timezone, locale),
    durationLabel: formatDurationLabel(
      Math.round((slot.endsAt.getTime() - slot.startsAt.getTime()) / 60_000),
      locale,
    ),
    clock: minutesToTime(
      zonedParts(slot.startsAt, timezone).hour * 60 + zonedParts(slot.startsAt, timezone).minute,
    ),
  };
}

export async function getAvailableSlots(
  tenantId: string,
  options?: {
    from?: Date;
    to?: Date;
    limit?: number;
    ignoreAppointmentId?: string;
    now?: Date;
    workerId?: string;
    bufferMinutes?: number;
    service?: string;
  },
) {
  const db = tenantDb(tenantId);
  const agent = await db.agentProfile.findFirst();
  if (!agent) return [];
  let openings = await db.availabilityRule.findMany();
  if (options?.workerId) {
    const worker = await db.worker.findFirst({
      where: { id: options.workerId },
      include: { hours: true },
    });
    if (!worker) return [];
    openings = worker.hours;
  }
  const from = options?.from ?? new Date();
  const to = options?.to ?? new Date(from.getTime() + 14 * 24 * 60 * 60 * 1000);
  const bufferMinutes =
    options?.bufferMinutes ??
    resolveListingBufferMinutes({
      services: parseServices(agent.servicesJson),
      defaultBufferMinutes: agent.defaultBufferMinutes,
      serviceName: options?.service,
    });
  // A listed slot may start just before `to` and still run for slotMinutes, then the buffer.
  const queryTo = listingQueryEnd(to, agent.slotMinutes, bufferMinutes);
  const rows = await db.appointment.findMany({
    where: {
      status: { notIn: [...NON_BLOCKING_APPOINTMENT_STATUSES] },
      AND: [
        busyWindowOverlapWhere(from, queryTo),
        ...(options?.workerId ? [{ OR: [{ workerId: options.workerId }, { workerId: null }] }] : []),
      ],
    },
    select: { id: true, startsAt: true, endsAt: true, busyUntil: true },
  });
  const busy = rows
    .filter((row) => row.id !== options?.ignoreAppointmentId)
    .map((row) => ({ startsAt: row.startsAt, endsAt: effectiveBusyUntil(row) }));
  const slots = generateSlots({
    from,
    to,
    timezone: agent.timezone,
    slotMinutes: agent.slotMinutes,
    bufferMinutes,
    openings,
    busy,
    now: options?.now ?? new Date(),
  });
  return options?.limit ? slots.slice(0, options.limit) : slots;
}
