import { addZonedDays, formatWhen, startOfZonedDay, zonedParts, zonedWeekday } from "@/lib/time";

/** Shortest visit the calendar and the booking API will store. */
export const MIN_APPOINTMENT_MINUTES = 10;
/** One local day, also the longest grid slot (a business open 00:00–24:00). */
export const DAY_MINUTES = 24 * 60;
/** Hotel stays: 1 through 7 days, inclusive. 7 days is 10,080 minutes. */
export const MAX_STAY_DAYS = 7;
export const MAX_APPOINTMENT_MINUTES = MAX_STAY_DAYS * DAY_MINUTES;
export const MAX_GRID_SLOT_MINUTES = DAY_MINUTES;
export const STAY_DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;
/** Lengths salons already book. These stay available next to day-long stays. */
export const STANDARD_APPOINTMENT_MINUTES = [30, 60, 120, 180] as const;

export type OpeningWindow = {
  dayOfWeek: number;
  startMin: number;
  endMin: number;
  enabled: boolean;
};

export type StayRequest =
  | { kind: "default" }
  | { kind: "minutes"; minutes: number }
  | { kind: "invalid" };

export function isAllowedDuration(minutes: number) {
  return Number.isInteger(minutes) && minutes >= MIN_APPOINTMENT_MINUTES && minutes <= MAX_APPOINTMENT_MINUTES;
}

export function stayDayCount(startsAt: Date, endsAt: Date) {
  const minutes = (endsAt.getTime() - startsAt.getTime()) / 60_000;
  if (!Number.isInteger(minutes) || minutes < DAY_MINUTES || minutes % DAY_MINUTES !== 0) return null;
  const days = minutes / DAY_MINUTES;
  if (days < 1 || days > MAX_STAY_DAYS) return null;
  return days;
}

export function endsAtFromMinutes(startsAt: Date, minutes: number) {
  return new Date(startsAt.getTime() + minutes * 60_000);
}

function present(value: unknown) {
  return value != null && String(value).trim() !== "";
}

function wholeNumber(value: unknown) {
  const numeric = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isInteger(numeric)) return null;
  return numeric;
}

/** Explicit stayDays wins. An empty request keeps the business slot length. */
export function readStayRequest(input: { durationMinutes?: unknown; stayDays?: unknown }): StayRequest {
  if (present(input.stayDays)) {
    const days = wholeNumber(input.stayDays);
    if (days == null || days < 1 || days > MAX_STAY_DAYS) return { kind: "invalid" };
    return { kind: "minutes", minutes: days * DAY_MINUTES };
  }
  if (present(input.durationMinutes)) {
    const minutes = wholeNumber(input.durationMinutes);
    if (minutes == null || !isAllowedDuration(minutes)) return { kind: "invalid" };
    return { kind: "minutes", minutes };
  }
  return { kind: "default" };
}

export function bookingDurationChoices(currentMinutes: number) {
  const ordered: number[] = [];
  const add = (minutes: number) => {
    if (!isAllowedDuration(minutes) || ordered.includes(minutes)) return;
    ordered.push(minutes);
  };
  add(currentMinutes);
  for (const minutes of STANDARD_APPOINTMENT_MINUTES) add(minutes);
  for (const days of STAY_DAY_OPTIONS) add(days * DAY_MINUTES);
  return ordered;
}

type DurationLabels = {
  minutes: string;
  hour: string;
  hours: string;
  day: string;
  days: string;
};

export function formatDurationChoice(minutes: number, labels: DurationLabels) {
  if (minutes === DAY_MINUTES) return labels.day;
  if (minutes > DAY_MINUTES && minutes % DAY_MINUTES === 0) {
    return labels.days.replaceAll("{days}", String(minutes / DAY_MINUTES));
  }
  if (minutes >= 60 && minutes % 60 === 0) {
    const hours = String(minutes / 60);
    const template = minutes === 60 ? labels.hour : labels.hours;
    return template.replaceAll("{hours}", hours);
  }
  return labels.minutes.replaceAll("{minutes}", String(minutes));
}

export function formatSlotPreset(
  minutes: number,
  labels: { minutes: string; hour: string; hours: string; day: string },
) {
  if (minutes === DAY_MINUTES) return labels.day;
  if (minutes >= 60 && minutes % 60 === 0) {
    const hours = String(minutes / 60);
    const template = minutes === 60 ? labels.hour : labels.hours;
    return template.replaceAll("{hours}", hours);
  }
  return `${minutes} ${labels.minutes}`;
}

export function formatStaySpan(startsAt: Date, endsAt: Date, timeZone: string, locale: "ro" | "en") {
  const days = stayDayCount(startsAt, endsAt);
  const range = `${formatWhen(startsAt, timeZone, locale)} – ${formatWhen(endsAt, timeZone, locale)}`;
  if (days === 1) return locale === "ro" ? `24 de ore · ${range}` : `24 hours · ${range}`;
  if (days != null) return locale === "ro" ? `${days} zile · ${range}` : `${days} days · ${range}`;
  return range;
}

export function overlapsRange(start: Date, end: Date) {
  return { startsAt: { lt: end }, endsAt: { gt: start } };
}

function clockMinutes(date: Date, timeZone: string) {
  const parts = zonedParts(date, timeZone);
  return parts.hour * 60 + parts.minute;
}

function openingOn(openings: OpeningWindow[], date: Date, timeZone: string) {
  const weekday = zonedWeekday(date, timeZone);
  return openings.find((item) => item.dayOfWeek === weekday) ?? null;
}

function openFor(rule: OpeningWindow | null) {
  return Boolean(rule?.enabled && rule.endMin > rule.startMin);
}

/**
 * Visits shorter than a day must sit inside that day's opening window.
 * A 24-hour or multi-day stay checks in and out during opening hours.
 * Nights in between only require the business (or worker) to be open that weekday,
 * so a 09:00–17:00 hotel can still keep a guest overnight.
 */
export function stayWithinOpenings(input: {
  startsAt: Date;
  endsAt: Date;
  timezone: string;
  openings: OpeningWindow[];
}) {
  const minutes = (input.endsAt.getTime() - input.startsAt.getTime()) / 60_000;
  if (!isAllowedDuration(minutes)) return false;
  const startRule = openingOn(input.openings, input.startsAt, input.timezone);
  if (!openFor(startRule) || !startRule) return false;
  const startClock = clockMinutes(input.startsAt, input.timezone);
  if (startClock < startRule.startMin || startClock >= startRule.endMin) return false;

  const startDay = startOfZonedDay(input.startsAt, input.timezone);
  const endOffsetMin = (input.endsAt.getTime() - startDay.getTime()) / 60_000;
  if (endOffsetMin <= DAY_MINUTES) {
    return endOffsetMin <= startRule.endMin && endOffsetMin > startClock;
  }

  const lastDay = startOfZonedDay(new Date(input.endsAt.getTime() - 1), input.timezone);
  let cursor = startDay;
  let guard = 0;
  while (cursor.getTime() <= lastDay.getTime() && guard < MAX_STAY_DAYS + 1) {
    const rule = openingOn(input.openings, cursor, input.timezone);
    if (!openFor(rule) || !rule) return false;
    const checkoutOnThisDay = cursor.getTime() === lastDay.getTime();
    if (checkoutOnThisDay) {
      const endClock = clockMinutes(input.endsAt, input.timezone);
      if (endClock < rule.startMin || endClock > rule.endMin) return false;
    }
    cursor = addZonedDays(cursor, 1, input.timezone);
    guard += 1;
  }
  return cursor.getTime() > lastDay.getTime();
}
