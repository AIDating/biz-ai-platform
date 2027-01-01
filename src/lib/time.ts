import { addDays } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";

export const DAY_INDEX = [0, 1, 2, 3, 4, 5, 6] as const;

export const MINUTES_PER_DAY = 24 * 60;

export function minutesToTime(minutes: number) {
  const safe = Math.max(0, Math.min(MINUTES_PER_DAY, Math.floor(minutes)));
  const hour = Math.floor(safe / 60);
  const minute = safe % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** `<input type="time">` cannot show 24:00, so end-of-day is edited as 23:59. */
export function minutesToTimeInput(minutes: number) {
  if (minutes >= MINUTES_PER_DAY) return "23:59";
  return minutesToTime(minutes);
}

export function timeToMinutes(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour === 24) return minute === 0 ? MINUTES_PER_DAY : null;
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

/**
 * Closing time from the hours form.
 * The time control stops at 23:59, and 24:00 is the same local midnight,
 * so both are stored as the end of the day (1440). A 24-hour slot then fits.
 */
export function closingTimeToMinutes(value: string) {
  const minutes = timeToMinutes(value);
  if (minutes == null) return null;
  if (minutes >= MINUTES_PER_DAY - 1) return MINUTES_PER_DAY;
  return minutes;
}

export function zonedParts(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
  let hour = Number(parts.hour);
  if (hour === 24) hour = 0;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour,
    minute: Number(parts.minute),
    weekday: parts.weekday ?? "",
  };
}

/** UTC instant for a wall-clock time in `timeZone`. The process timezone should be UTC. */
export function zonedWallTime(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
) {
  return fromZonedTime(new Date(year, month - 1, day, hour, minute, 0), timeZone);
}

/**
 * Same as `zonedWallTime`, but returns null when that local clock time does not
 * exist (DST spring-forward gap) or does not round-trip to the requested parts.
 */
export function zonedWallTimeIfValid(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
) {
  const instant = zonedWallTime(year, month, day, hour, minute, timeZone);
  if (Number.isNaN(instant.getTime())) return null;
  const parts = zonedParts(instant, timeZone);
  if (
    parts.year !== year ||
    parts.month !== month ||
    parts.day !== day ||
    parts.hour !== hour ||
    parts.minute !== minute
  ) {
    return null;
  }
  return instant;
}

export function startOfZonedDay(date: Date, timeZone: string) {
  const parts = zonedParts(date, timeZone);
  return zonedWallTime(parts.year, parts.month, parts.day, 0, 0, timeZone);
}

export function addZonedDays(date: Date, amount: number, timeZone: string) {
  const shifted = addDays(toZonedTime(date, timeZone), amount);
  return fromZonedTime(shifted, timeZone);
}

export function zonedWeekday(date: Date, timeZone: string) {
  return toZonedTime(date, timeZone).getDay();
}

export function formatWhen(date: Date, timeZone: string, locale: "ro" | "en") {
  return new Intl.DateTimeFormat(locale === "ro" ? "ro-RO" : "en-GB", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatTime(date: Date, timeZone: string, locale: "ro" | "en") {
  return new Intl.DateTimeFormat(locale === "ro" ? "ro-RO" : "en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDay(date: Date, timeZone: string, locale: "ro" | "en") {
  return new Intl.DateTimeFormat(locale === "ro" ? "ro-RO" : "en-GB", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

export function dayKey(date: Date, timeZone: string) {
  const parts = zonedParts(date, timeZone);
  const month = String(parts.month).padStart(2, "0");
  const day = String(parts.day).padStart(2, "0");
  return `${parts.year}-${month}-${day}`;
}

export function parseDayKey(value: string, timeZone: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return zonedWallTime(year, month, day, 0, 0, timeZone);
}
