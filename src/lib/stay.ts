import { addZonedDays, formatWhen, startOfZonedDay, zonedParts, zonedWeekday } from "@/lib/time";

/** Shortest visit the calendar and the booking API will store. */
export const MIN_APPOINTMENT_MINUTES = 10;
/** One local day, also the longest grid slot (a business open 00:00–24:00). */
export const DAY_MINUTES = 24 * 60;
/** Hotel stays: 1 through 7 days, inclusive. 7 days is 10,080 minutes. */
export const MAX_STAY_DAYS = 7;
export const MAX_APPOINTMENT_MINUTES = MAX_STAY_DAYS * DAY_MINUTES;
export const MAX_GRID_SLOT_MINUTES = DAY_MINUTES;
/** First offered length, and the step between choices up to 24 hours. */
export const DURATION_STEP_MINUTES = 30;

/** 30, 60, 90, …, 1410, 1440. One day is the last step, not a separate entry. */
export function halfHourDurations() {
  const steps: number[] = [];
  for (let minutes = DURATION_STEP_MINUTES; minutes <= DAY_MINUTES; minutes += DURATION_STEP_MINUTES) {
    steps.push(minutes);
  }
  return steps;
}

/** Appointment lengths: every 30 minutes through 24 hours, then 2–7 days. */
export function appointmentDurationChoices() {
  const stays: number[] = [];
  for (let days = 2; days <= MAX_STAY_DAYS; days += 1) stays.push(days * DAY_MINUTES);
  return [...halfHourDurations(), ...stays];
}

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
  const ordered = appointmentDurationChoices();
  if (isAllowedDuration(currentMinutes) && !ordered.includes(currentMinutes)) {
    return [currentMinutes, ...ordered];
  }
  return ordered;
}

/**
 * Human length for every screen and message.
 * Under an hour stays in minutes. From 60 minutes up the text is hours or days,
 * so a visitor never sees 90 min, 930 min, 1440 min, or 10080 min.
 * 1440 minutes is 24h with an explicit "1 day" / "1 zi", then 2–7 days follow.
 */
export function formatDurationLabel(minutes: number, locale: "ro" | "en"): string {
  const whole = Math.round(minutes);
  if (!Number.isFinite(whole) || whole < 0) return "";
  if (whole === DAY_MINUTES) return locale === "ro" ? "24 ore (1 zi)" : "24 hours (1 day)";
  if (whole > DAY_MINUTES && whole % DAY_MINUTES === 0) {
    const days = whole / DAY_MINUTES;
    return locale === "ro" ? `${days} zile` : `${days} ${days === 1 ? "day" : "days"}`;
  }
  if (whole > DAY_MINUTES) {
    const days = Math.floor(whole / DAY_MINUTES);
    const rest: string = formatDurationLabel(whole % DAY_MINUTES, locale);
    const dayLabel = locale === "ro" ? (days === 1 ? "1 zi" : `${days} zile`) : `${days} ${days === 1 ? "day" : "days"}`;
    return rest ? `${dayLabel} ${rest}` : dayLabel;
  }
  if (whole < 60) return `${whole} min`;
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (locale === "ro") {
    const hourWord = hours === 1 ? "oră" : "ore";
    return rest === 0 ? `${hours} ${hourWord}` : `${hours} ${hourWord} ${rest} min`;
  }
  const hourWord = hours === 1 ? "hour" : "hours";
  return rest === 0 ? `${hours} ${hourWord}` : `${hours} ${hourWord} ${rest} min`;
}

export function formatDurationChoice(minutes: number, locale: "ro" | "en") {
  return formatDurationLabel(minutes, locale);
}

export function formatSlotPreset(minutes: number, locale: "ro" | "en") {
  return formatDurationLabel(minutes, locale);
}

export function formatStaySpan(startsAt: Date, endsAt: Date, timeZone: string, locale: "ro" | "en") {
  const range = `${formatWhen(startsAt, timeZone, locale)} – ${formatWhen(endsAt, timeZone, locale)}`;
  const minutes = Math.round((endsAt.getTime() - startsAt.getTime()) / 60_000);
  if (minutes >= 60) return `${formatDurationLabel(minutes, locale)} · ${range}`;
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
 * A visit that stays on one local day, including 12 hours inside a 00:00–24:00 day,
 * must sit inside that day's opening window.
 * Anything that crosses midnight — 20 hours, 24 hours, or 2–7 days — checks in and
 * out during opening hours. The night itself does not have to fall inside those hours,
 * so a 09:00–17:00 hotel can keep a guest overnight when checkout is still inside hours.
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
