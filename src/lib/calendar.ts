import {
  busyWindowOverlapWhere,
  effectiveBusyUntil,
  normalizeAppointmentStatus,
  normalizePaymentStatus,
  statusBlocksSlot,
  type AppointmentPaymentStatus,
  type AppointmentStatus,
} from "@/lib/appointments";
import { workerDisplayName } from "@/lib/booking-plan";
import { formatServiceLine, serviceMoney } from "@/lib/fx";
import { quoteServices } from "@/lib/fx-rate";
import { annotateAppointmentsWithBlock } from "@/lib/clients";
import { tenantDb } from "@/lib/tenant-db";
import { generateSlots, rangesOverlap } from "@/lib/slots";
import { formatStaySpan, stayDayCount } from "@/lib/stay";
import {
  addZonedDays,
  dayKey,
  formatDay,
  formatTime,
  parseDayKey,
  startOfZonedDay,
  zonedWeekday,
} from "@/lib/time";

export type CalendarAppointment = {
  id: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  service: string;
  notes: string;
  status: AppointmentStatus;
  paymentStatus: AppointmentPaymentStatus;
  bufferMinutes: number;
  busyUntil: string;
  busyUntilLabel: string;
  /** Null means the booking sits in the business-wide slot and can take any worker. */
  workerId: string | null;
  workerName: string;
  startsAt: string;
  endsAt: string;
  stayLabel: string;
  stayDays: number | null;
  visitorId?: string | null;
  clientBlocked?: boolean;
};

export type CalendarStay = CalendarAppointment & { continues: boolean };

export type CalendarSlot = {
  startsAt: string;
  endsAt: string;
  timeLabel: string;
  appointment: CalendarAppointment | null;
  /** True when this card continues a visit that started on an earlier day. */
  continues?: boolean;
};

export type CalendarServiceOption = {
  name: string;
  durationMin: number | null;
  bufferMin: number | null;
  priceLabel: string;
  display: string;
};

export type CalendarDay = {
  date: string;
  label: string;
  closed: boolean;
  isToday: boolean;
  slots: CalendarSlot[];
  /** Every generated slot start for the day, including times covered by a longer visit. */
  dropSlots: { startsAt: string; timeLabel: string }[];
  stays: CalendarStay[];
};

/**
 * Week cards stay on the start day when only the post-service buffer crosses midnight.
 * A visit whose own end continues into the next day still appears on that day.
 */
export function visitCardBelongsOnDay(
  appointment: { startsAt: Date; endsAt: Date },
  day: Date,
  dayEnd: Date,
) {
  if (appointment.startsAt >= dayEnd) return false;
  if (appointment.startsAt < day && appointment.endsAt <= day) return false;
  return true;
}

/**
 * Place a visit card on this day. A continuation keeps the card visible, but its
 * row start stays on this day so the week board does not reschedule to yesterday.
 */
export function visitCardPlacementOnDay(
  appointment: { startsAt: Date; endsAt: Date },
  day: Date,
  dayEnd: Date,
  dayGenerated: { startsAt: Date; endsAt: Date }[],
  takenStarts: Set<string>,
): { startsAt: Date; continues: boolean } | null {
  if (!visitCardBelongsOnDay(appointment, day, dayEnd)) return null;
  if (appointment.startsAt >= day) {
    return { startsAt: appointment.startsAt, continues: false };
  }
  const anchor = dayGenerated.find(
    (slot) =>
      slot.startsAt >= day &&
      slot.startsAt < dayEnd &&
      !takenStarts.has(slot.startsAt.toISOString()) &&
      rangesOverlap(slot.startsAt, slot.endsAt, appointment.startsAt, appointment.endsAt),
  );
  return { startsAt: anchor?.startsAt ?? day, continues: true };
}

export async function buildWeek(tenantId: string, weekParam: string | undefined, locale: "ro" | "en") {
  const db = tenantDb(tenantId);
  const agent = await db.agentProfile.findFirst();
  if (!agent) return null;
  const openings = await db.availabilityRule.findMany();
  const timezone = agent.timezone;
  const requested = weekParam ? parseDayKey(weekParam, timezone) : null;
  const anchor = startOfWeek(requested ?? new Date(), timezone);
  const end = addZonedDays(anchor, 7, timezone);
  const slots = generateSlots({
    from: anchor,
    to: end,
    timezone,
    slotMinutes: agent.slotMinutes,
    openings,
    busy: [],
    includePast: true,
  });
  const loadedAppointments = await db.appointment.findMany({
    where: busyWindowOverlapWhere(anchor, end),
    include: { worker: true },
    orderBy: { startsAt: "asc" },
  });
  const allAppointments = await annotateAppointmentsWithBlock(tenantId, loadedAppointments);
  const appointments = allAppointments.filter((appointment) => statusBlocksSlot(appointment.status));
  const released = allAppointments
    .filter((appointment) => !statusBlocksSlot(appointment.status))
    .map((appointment) => toCalendarAppointment(appointment, timezone, locale));

  const workerRows = await db.worker.findMany({ orderBy: { position: "asc" } });
  const workers = workerRows.map((worker) => ({
    id: worker.id,
    name: workerDisplayName(worker, locale),
  }));
  const today = dayKey(new Date(), timezone);
  const days: CalendarDay[] = [];

  for (let index = 0; index < 7; index += 1) {
    const day = addZonedDays(anchor, index, timezone);
    const dayEnd = addZonedDays(day, 1, timezone);
    const key = dayKey(day, timezone);
    const weekday = zonedWeekday(day, timezone);
    const rule = openings.find((item) => item.dayOfWeek === weekday);
    const closed = !rule?.enabled;
    const covering = appointments.filter(
      (appointment) => appointment.startsAt < dayEnd && effectiveBusyUntil(appointment) > day,
    );
    const stayRows = covering.filter(
      (appointment) => stayDayCount(appointment.startsAt, appointment.endsAt, timezone) != null,
    );
    const visits = covering.filter(
      (appointment) => stayDayCount(appointment.startsAt, appointment.endsAt, timezone) == null,
    );
    const daySlots: CalendarSlot[] = [];
    const dayGenerated = slots.filter((item) => dayKey(item.startsAt, timezone) === key);
    for (const slot of dayGenerated) {
      if (stayRows.some((stay) => rangesOverlap(slot.startsAt, slot.endsAt, stay.startsAt, stay.endsAt))) continue;
      const visit = visits.find((appointment) =>
        rangesOverlap(slot.startsAt, slot.endsAt, appointment.startsAt, effectiveBusyUntil(appointment)),
      );
      if (visit) {
        const shown = daySlots.some((item) => item.appointment?.id === visit.id);
        const startsHere = visit.startsAt.getTime() === slot.startsAt.getTime();
        if (shown || !startsHere) continue;
      }
      daySlots.push({
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
        timeLabel: formatTime(slot.startsAt, timezone, locale),
        appointment: visit ? toCalendarAppointment(visit, timezone, locale) : null,
      });
    }
    for (const appointment of visits) {
      if (daySlots.some((slot) => slot.appointment?.id === appointment.id)) continue;
      const takenStarts = new Set(
        daySlots.filter((slot) => slot.appointment).map((slot) => slot.startsAt),
      );
      const placement = visitCardPlacementOnDay(appointment, day, dayEnd, dayGenerated, takenStarts);
      if (!placement) continue;
      daySlots.push({
        startsAt: placement.startsAt.toISOString(),
        endsAt: appointment.endsAt.toISOString(),
        timeLabel: formatTime(placement.startsAt, timezone, locale),
        appointment: toCalendarAppointment(appointment, timezone, locale),
        continues: placement.continues,
      });
    }
    daySlots.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    days.push({
      date: key,
      label: formatDay(day, timezone, locale),
      closed,
      isToday: key === today,
      slots: daySlots,
      dropSlots: dayGenerated.map((slot) => ({
        startsAt: slot.startsAt.toISOString(),
        timeLabel: formatTime(slot.startsAt, timezone, locale),
      })),
      stays: stayRows.map((appointment) => ({
        ...toCalendarAppointment(appointment, timezone, locale),
        continues: appointment.startsAt < day,
      })),
    });
  }

  const quoted = await quoteServices(agent.servicesJson, locale);
  return {
    timezone,
    slotMinutes: agent.slotMinutes,
    defaultBufferMinutes: agent.defaultBufferMinutes,
    weekStart: dayKey(anchor, timezone),
    prevWeek: dayKey(addZonedDays(anchor, -7, timezone), timezone),
    nextWeek: dayKey(addZonedDays(anchor, 7, timezone), timezone),
    workers,
    services: quoted.services.map((service) => ({
      name: service.name,
      durationMin: service.durationMin,
      bufferMin: service.bufferMin ?? null,
      priceLabel: serviceMoney(service, locale, quoted.quote.ronPerGbp).label,
      display: formatServiceLine(service, locale, quoted.quote.ronPerGbp),
    })),
    fx: quoted.quote,
    days,
    released,
  };
}

export function startOfWeek(date: Date, timeZone: string) {
  const start = startOfZonedDay(date, timeZone);
  const weekday = zonedWeekday(start, timeZone);
  const delta = weekday === 0 ? -6 : 1 - weekday;
  return addZonedDays(start, delta, timeZone);
}

export function toCalendarAppointment(
  appointment: {
    id: string;
    clientName: string;
    clientPhone: string;
    clientEmail: string;
    service: string;
    notes: string;
    status: string;
    paymentStatus: string;
    bufferMinutes: number;
    busyUntil: Date | null;
    workerId: string | null;
    startsAt: Date;
    endsAt: Date;
    visitorId?: string | null;
    clientBlocked?: boolean;
    worker?: { customName: string; position: number } | null;
  },
  timezone: string,
  locale: "ro" | "en",
): CalendarAppointment {
  const stayDays = stayDayCount(appointment.startsAt, appointment.endsAt, timezone);
  const effectiveEnd = effectiveBusyUntil(appointment);
  return {
    id: appointment.id,
    clientName: appointment.clientName,
    clientPhone: appointment.clientPhone,
    clientEmail: appointment.clientEmail,
    service: appointment.service,
    notes: appointment.notes,
    status: normalizeAppointmentStatus(appointment.status),
    paymentStatus: normalizePaymentStatus(appointment.paymentStatus),
    bufferMinutes: appointment.bufferMinutes ?? 0,
    busyUntil: effectiveEnd.toISOString(),
    busyUntilLabel: formatTime(effectiveEnd, timezone, locale),
    workerId: appointment.workerId,
    workerName: appointment.worker ? workerDisplayName(appointment.worker, locale) : "",
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    stayDays,
    stayLabel: stayDays ? formatStaySpan(appointment.startsAt, appointment.endsAt, timezone, locale) : "",
    visitorId: appointment.visitorId ?? null,
    clientBlocked: Boolean(appointment.clientBlocked),
  };
}
