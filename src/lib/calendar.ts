import { workerDisplayName } from "@/lib/booking-plan";
import { formatServiceLine, serviceMoney } from "@/lib/fx";
import { quoteServices } from "@/lib/fx-rate";
import { tenantDb } from "@/lib/tenant-db";
import { generateSlots, rangesOverlap } from "@/lib/slots";
import { formatStaySpan, overlapsRange, stayDayCount } from "@/lib/stay";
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
  status: string;
  /** Null means the booking sits in the business-wide slot and can take any worker. */
  workerId: string | null;
  workerName: string;
  startsAt: string;
  endsAt: string;
  stayLabel: string;
  stayDays: number | null;
};

export type CalendarStay = CalendarAppointment & { continues: boolean };

export type CalendarSlot = {
  startsAt: string;
  endsAt: string;
  timeLabel: string;
  appointment: CalendarAppointment | null;
};

export type CalendarServiceOption = {
  name: string;
  durationMin: number | null;
  priceLabel: string;
  display: string;
};

export type CalendarDay = {
  date: string;
  label: string;
  closed: boolean;
  isToday: boolean;
  slots: CalendarSlot[];
  stays: CalendarStay[];
};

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
  const appointments = await db.appointment.findMany({
    where: {
      status: { not: "cancelled" },
      ...overlapsRange(anchor, end),
    },
    include: { worker: true },
    orderBy: { startsAt: "asc" },
  });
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
    const covering = appointments.filter((appointment) => appointment.startsAt < dayEnd && appointment.endsAt > day);
    const stayRows = covering.filter((appointment) => stayDayCount(appointment.startsAt, appointment.endsAt, timezone) != null);
    const visits = covering.filter((appointment) => stayDayCount(appointment.startsAt, appointment.endsAt, timezone) == null);
    const daySlots: CalendarSlot[] = [];
    for (const slot of slots.filter((item) => dayKey(item.startsAt, timezone) === key)) {
      if (stayRows.some((stay) => rangesOverlap(slot.startsAt, slot.endsAt, stay.startsAt, stay.endsAt))) continue;
      const visit = visits.find((appointment) =>
        rangesOverlap(slot.startsAt, slot.endsAt, appointment.startsAt, appointment.endsAt),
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
        appointment: visit ? toCard(visit, timezone, locale) : null,
      });
    }
    for (const appointment of visits) {
      if (daySlots.some((slot) => slot.appointment?.id === appointment.id)) continue;
      daySlots.push({
        startsAt: appointment.startsAt.toISOString(),
        endsAt: appointment.endsAt.toISOString(),
        timeLabel: formatTime(appointment.startsAt, timezone, locale),
        appointment: toCard(appointment, timezone, locale),
      });
    }
    daySlots.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    days.push({
      date: key,
      label: formatDay(day, timezone, locale),
      closed,
      isToday: key === today,
      slots: daySlots,
      stays: stayRows.map((appointment) => ({
        ...toCard(appointment, timezone, locale),
        continues: appointment.startsAt < day,
      })),
    });
  }

  const quoted = await quoteServices(agent.servicesJson, locale);
  return {
    timezone,
    weekStart: dayKey(anchor, timezone),
    prevWeek: dayKey(addZonedDays(anchor, -7, timezone), timezone),
    nextWeek: dayKey(addZonedDays(anchor, 7, timezone), timezone),
    workers,
    services: quoted.services.map((service) => ({
      name: service.name,
      durationMin: service.durationMin,
      priceLabel: serviceMoney(service, locale, quoted.quote.ronPerGbp).label,
      display: formatServiceLine(service, locale, quoted.quote.ronPerGbp),
    })),
    fx: quoted.quote,
    days,
  };
}

function startOfWeek(date: Date, timeZone: string) {
  const start = startOfZonedDay(date, timeZone);
  const weekday = zonedWeekday(start, timeZone);
  const delta = weekday === 0 ? -6 : 1 - weekday;
  return addZonedDays(start, delta, timeZone);
}

function toCard(
  appointment: {
    id: string;
    clientName: string;
    clientPhone: string;
    clientEmail: string;
    service: string;
    notes: string;
    status: string;
    workerId: string | null;
    startsAt: Date;
    endsAt: Date;
    worker?: { customName: string; position: number } | null;
  },
  timezone: string,
  locale: "ro" | "en",
): CalendarAppointment {
  const stayDays = stayDayCount(appointment.startsAt, appointment.endsAt, timezone);
  return {
    id: appointment.id,
    clientName: appointment.clientName,
    clientPhone: appointment.clientPhone,
    clientEmail: appointment.clientEmail,
    service: appointment.service,
    notes: appointment.notes,
    status: appointment.status,
    workerId: appointment.workerId,
    workerName: appointment.worker ? workerDisplayName(appointment.worker, locale) : "",
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    stayDays,
    stayLabel: stayDays ? formatStaySpan(appointment.startsAt, appointment.endsAt, timezone, locale) : "",
  };
}
