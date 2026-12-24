import { busyWindowOverlapWhere, statusBlocksSlot } from "@/lib/appointments";
import { workerDisplayName } from "@/lib/booking-plan";
import {
  toCalendarAppointment,
  type CalendarAppointment,
  type CalendarServiceOption,
  type CalendarStay,
} from "@/lib/calendar";
import { formatServiceLine, serviceMoney } from "@/lib/fx";
import { quoteServices } from "@/lib/fx-rate";
import { openingEndMin } from "@/lib/stay";
import { annotateAppointmentsWithBlock } from "@/lib/clients";
import { tenantDb } from "@/lib/tenant-db";
import {
  addZonedDays,
  dayKey,
  formatDay,
  minutesToTime,
  parseDayKey,
  startOfZonedDay,
  zonedParts,
  zonedWallTime,
  zonedWeekday,
} from "@/lib/time";

export type DayAxisTick = {
  minute: number;
  label: string;
  startsAt: string;
};

export type PositionedAppointment = CalendarAppointment & {
  startMin: number;
  endMin: number;
  topPct: number;
  heightPct: number;
};

export type DayColumn = {
  workerId: string | null;
  name: string;
  appointments: PositionedAppointment[];
};

export type DayCalendar = {
  date: string;
  label: string;
  closed: boolean;
  isToday: boolean;
  timezone: string;
  slotMinutes: number;
  defaultBufferMinutes: number;
  axisStartMin: number;
  axisEndMin: number;
  ticks: DayAxisTick[];
  columns: DayColumn[];
  stays: CalendarStay[];
  released: CalendarAppointment[];
  prevDay: string;
  nextDay: string;
  weekStart: string;
  workers: { id: string; name: string }[];
  services: CalendarServiceOption[];
};

export type BuildDayInput = {
  date: string;
  timezone: string;
  locale: "ro" | "en";
  slotMinutes: number;
  defaultBufferMinutes?: number;
  openings: { dayOfWeek: number; startMin: number; endMin: number; enabled: boolean }[];
  workers: { id: string; name: string }[];
  appointments: CalendarAppointment[];
  unassignedLabel: string;
  now?: Date;
};

const DEFAULT_AXIS_START = 8 * 60;
const DEFAULT_AXIS_END = 18 * 60;

export function clockMinutesOnDay(date: Date, timeZone: string): number {
  const parts = zonedParts(date, timeZone);
  return parts.hour * 60 + parts.minute;
}

export function snapMinutesToSlot(
  minute: number,
  axisStartMin: number,
  slotMinutes: number,
  axisEndMin: number,
): number {
  const slot = Number.isInteger(slotMinutes) && slotMinutes > 0 ? slotMinutes : 30;
  const lastStart = Math.max(axisStartMin, axisEndMin - slot);
  const offset = minute - axisStartMin;
  const snapped = axisStartMin + Math.round(offset / slot) * slot;
  return Math.min(lastStart, Math.max(axisStartMin, snapped));
}

export function minutesFromPointerOffset(
  offsetY: number,
  height: number,
  axisStartMin: number,
  axisEndMin: number,
  slotMinutes: number,
): number {
  const span = Math.max(1, axisEndMin - axisStartMin);
  const ratio = height > 0 ? Math.min(1, Math.max(0, offsetY / height)) : 0;
  const raw = axisStartMin + ratio * span;
  return snapMinutesToSlot(raw, axisStartMin, slotMinutes, axisEndMin);
}

/** Linear position of a clock minute on the opening-hours axis, 0–100. */
export function axisOffsetPct(minute: number, axisStartMin: number, axisEndMin: number): number {
  const span = Math.max(1, axisEndMin - axisStartMin);
  return ((minute - axisStartMin) / span) * 100;
}

export function axisHeightPx(axisStartMin: number, axisEndMin: number, slotMinutes: number, slotPx: number): number {
  const slot = Number.isInteger(slotMinutes) && slotMinutes > 0 ? slotMinutes : 30;
  const span = Math.max(slot, axisEndMin - axisStartMin);
  return (span / slot) * slotPx;
}

/** Convert a drop pointer into the appointment start, preserving where the block was grabbed. */
export function dropMinuteFromPointer(input: {
  pointerOffsetY: number;
  grabOffsetY: number;
  height: number;
  axisStartMin: number;
  axisEndMin: number;
  slotMinutes: number;
}): number {
  return minutesFromPointerOffset(
    input.pointerOffsetY - input.grabOffsetY,
    input.height,
    input.axisStartMin,
    input.axisEndMin,
    input.slotMinutes,
  );
}

export function wallTimeOnDay(dateKey: string, minute: number, timeZone: string): Date | null {
  const day = parseDayKey(dateKey, timeZone);
  if (!day) return null;
  const parts = zonedParts(day, timeZone);
  const hour = Math.floor(minute / 60);
  const mins = minute % 60;
  return zonedWallTime(parts.year, parts.month, parts.day, hour, mins, timeZone);
}

function axisForDay(
  date: Date,
  timezone: string,
  slotMinutes: number,
  openings: BuildDayInput["openings"],
): { closed: boolean; axisStartMin: number; axisEndMin: number } {
  const weekday = zonedWeekday(date, timezone);
  const rule = openings.find((item) => item.dayOfWeek === weekday);
  const endMin = rule ? openingEndMin(rule.endMin) : 0;
  if (!rule?.enabled || endMin <= rule.startMin) {
    return { closed: true, axisStartMin: DEFAULT_AXIS_START, axisEndMin: DEFAULT_AXIS_END };
  }
  return { closed: false, axisStartMin: rule.startMin, axisEndMin: endMin };
}

function positionAppointment(
  appointment: CalendarAppointment,
  timezone: string,
  axisStartMin: number,
  axisEndMin: number,
): PositionedAppointment {
  const start = new Date(appointment.startsAt);
  const end = new Date(appointment.endsAt);
  const startMin = clockMinutesOnDay(start, timezone);
  let endMin = clockMinutesOnDay(end, timezone);
  if (endMin <= startMin) endMin = startMin + Math.max(10, Math.round((end.getTime() - start.getTime()) / 60_000));
  const span = Math.max(1, axisEndMin - axisStartMin);
  const clippedStart = Math.min(axisEndMin, Math.max(axisStartMin, startMin));
  const clippedEnd = Math.min(axisEndMin, Math.max(clippedStart + 8, endMin));
  return {
    ...appointment,
    startMin,
    endMin,
    topPct: axisOffsetPct(clippedStart, axisStartMin, axisEndMin),
    heightPct: Math.max(4, ((clippedEnd - clippedStart) / span) * 100),
  };
}

/**
 * Pure Day-view layout: opening-hours axis, one column per worker plus
 * Unassigned, and positioned appointment blocks. No database access.
 */
export function buildDay(input: BuildDayInput): Omit<
  DayCalendar,
  "prevDay" | "nextDay" | "weekStart" | "services" | "defaultBufferMinutes"
> & { defaultBufferMinutes: number } {
  const day = parseDayKey(input.date, input.timezone) ?? startOfZonedDay(input.now ?? new Date(), input.timezone);
  const date = dayKey(day, input.timezone);
  const dayEnd = addZonedDays(day, 1, input.timezone);
  const { closed, axisStartMin, axisEndMin } = axisForDay(day, input.timezone, input.slotMinutes, input.openings);
  const today = dayKey(input.now ?? new Date(), input.timezone);

  const ticks: DayAxisTick[] = [];
  const slot = Number.isInteger(input.slotMinutes) && input.slotMinutes > 0 ? input.slotMinutes : 30;
  for (let minute = axisStartMin; minute < axisEndMin; minute += slot) {
    const startsAt = wallTimeOnDay(date, minute, input.timezone);
    ticks.push({
      minute,
      label: minutesToTime(minute),
      startsAt: (startsAt ?? day).toISOString(),
    });
  }

  const covering = input.appointments.filter((appointment) => {
    const start = new Date(appointment.startsAt);
    const busyUntil = new Date(appointment.busyUntil || appointment.endsAt);
    return start < dayEnd && busyUntil > day;
  });
  const stays: CalendarStay[] = covering
    .filter((appointment) => appointment.stayDays != null)
    .map((appointment) => ({
      ...appointment,
      continues: new Date(appointment.startsAt) < day,
    }));
  const visits = covering.filter((appointment) => appointment.stayDays == null && statusBlocksSlot(appointment.status));
  const released = covering.filter((appointment) => !statusBlocksSlot(appointment.status));

  const columns: DayColumn[] = [
    ...input.workers.map((worker) => ({
      workerId: worker.id,
      name: worker.name,
      appointments: visits
        .filter((appointment) => appointment.workerId === worker.id)
        .map((appointment) => positionAppointment(appointment, input.timezone, axisStartMin, axisEndMin))
        .sort((a, b) => a.startMin - b.startMin),
    })),
    {
      workerId: null,
      name: input.unassignedLabel,
      appointments: visits
        .filter((appointment) => !appointment.workerId)
        .map((appointment) => positionAppointment(appointment, input.timezone, axisStartMin, axisEndMin))
        .sort((a, b) => a.startMin - b.startMin),
    },
  ];

  return {
    date,
    label: formatDay(day, input.timezone, input.locale),
    closed,
    isToday: date === today,
    timezone: input.timezone,
    slotMinutes: slot,
    defaultBufferMinutes: input.defaultBufferMinutes ?? 0,
    axisStartMin,
    axisEndMin,
    ticks,
    columns,
    stays,
    released,
    workers: input.workers,
  };
}

export async function loadDayCalendar(
  tenantId: string,
  dayParam: string | undefined,
  locale: "ro" | "en",
  unassignedLabel: string,
): Promise<DayCalendar | null> {
  const db = tenantDb(tenantId);
  const agent = await db.agentProfile.findFirst();
  if (!agent) return null;
  const openings = await db.availabilityRule.findMany();
  const timezone = agent.timezone;
  const requested = dayParam ? parseDayKey(dayParam, timezone) : null;
  const day = startOfZonedDay(requested ?? new Date(), timezone);
  const date = dayKey(day, timezone);
  const dayEnd = addZonedDays(day, 1, timezone);
  const loadedAppointments = await db.appointment.findMany({
    where: busyWindowOverlapWhere(day, dayEnd),
    include: { worker: true },
    orderBy: { startsAt: "asc" },
  });
  const allAppointments = await annotateAppointmentsWithBlock(tenantId, loadedAppointments);
  const workerRows = await db.worker.findMany({ orderBy: { position: "asc" } });
  const workers = workerRows.map((worker) => ({
    id: worker.id,
    name: workerDisplayName(worker, locale),
  }));
  const cards = allAppointments.map((appointment) => toCalendarAppointment(appointment, timezone, locale));
  const layout = buildDay({
    date,
    timezone,
    locale,
    slotMinutes: agent.slotMinutes,
    defaultBufferMinutes: agent.defaultBufferMinutes,
    openings,
    workers,
    appointments: cards,
    unassignedLabel,
  });
  const quoted = await quoteServices(agent.servicesJson, locale);
  const weekday = zonedWeekday(day, timezone);
  const delta = weekday === 0 ? -6 : 1 - weekday;
  const weekStart = dayKey(addZonedDays(day, delta, timezone), timezone);

  return {
    ...layout,
    prevDay: dayKey(addZonedDays(day, -1, timezone), timezone),
    nextDay: dayKey(addZonedDays(day, 1, timezone), timezone),
    weekStart,
    services: quoted.services.map((service) => ({
      name: service.name,
      durationMin: service.durationMin,
      bufferMin: service.bufferMin ?? null,
      priceLabel: serviceMoney(service, locale, quoted.quote.ronPerGbp).label,
      display: formatServiceLine(service, locale, quoted.quote.ronPerGbp),
    })),
  };
}
