import { DAY_MINUTES, MAX_APPOINTMENT_MINUTES, MAX_STAY_DAYS, MIN_APPOINTMENT_MINUTES } from "@/lib/stay";

export const SERVICE_DURATION_UNITS = ["minutes", "hours", "days"] as const;
export type ServiceDurationUnit = (typeof SERVICE_DURATION_UNITS)[number];

export function parseServiceDurationUnit(value: unknown): ServiceDurationUnit | null {
  const text = String(value ?? "").trim();
  if (text === "minutes" || text === "hours" || text === "days") return text;
  return null;
}

/** Whole days, then whole hours, otherwise minutes. 1440 is 1 day, 90 stays 90 minutes. */
export function splitServiceDuration(minutes: number): { amount: string; unit: ServiceDurationUnit } {
  const whole = Math.round(minutes);
  if (Number.isFinite(whole) && whole > 0 && whole % DAY_MINUTES === 0) {
    return { amount: String(whole / DAY_MINUTES), unit: "days" };
  }
  if (Number.isFinite(whole) && whole > 0 && whole % 60 === 0) {
    return { amount: String(whole / 60), unit: "hours" };
  }
  return { amount: Number.isFinite(whole) ? String(Math.max(0, whole)) : "", unit: "minutes" };
}

export function durationDraft(minutes: number | null | undefined): { amount: string; unit: ServiceDurationUnit } {
  if (minutes == null || !Number.isFinite(minutes) || minutes <= 0) return { amount: "", unit: "minutes" };
  return splitServiceDuration(minutes);
}

/** Singular when the amount is exactly 1. Empty amounts use the plural word. */
export function durationUnitLabel(unit: ServiceDurationUnit, amount: number, locale: "ro" | "en"): string {
  const singular = amount === 1;
  if (locale === "ro") {
    if (unit === "minutes") return singular ? "minut" : "minute";
    if (unit === "hours") return singular ? "oră" : "ore";
    return singular ? "zi" : "zile";
  }
  if (unit === "minutes") return singular ? "minute" : "minutes";
  if (unit === "hours") return singular ? "hour" : "hours";
  return singular ? "day" : "days";
}

export function labelAmount(amount: string): number {
  const numeric = Number(amount.trim().replace(",", "."));
  if (!amount.trim() || !Number.isFinite(numeric)) return 2;
  return numeric;
}

/**
 * Minutes, hours, or days → stored minutes.
 * Empty is "no duration". Hours may be decimal (1.5 = 90). Days are whole numbers 1–7.
 * Anything outside 10 minutes … 7 days is invalid.
 */
export function serviceDurationToMinutes(amountRaw: string, unit: ServiceDurationUnit): number | null | "invalid" {
  const text = amountRaw.trim();
  if (!text) return null;
  if (unit === "days") {
    const normalized = text.replace(",", ".");
    if (!/^\d+(?:\.0+)?$/.test(normalized)) return "invalid";
    const days = Number(normalized);
    if (!Number.isInteger(days) || days < 1 || days > MAX_STAY_DAYS) return "invalid";
    return days * DAY_MINUTES;
  }
  if (unit === "minutes") {
    if (!/^\d+$/.test(text)) return "invalid";
    const minutes = Number(text);
    if (minutes < MIN_APPOINTMENT_MINUTES || minutes > MAX_APPOINTMENT_MINUTES) return "invalid";
    return minutes;
  }
  const normalized = text.replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return "invalid";
  const hours = Number(normalized);
  if (!Number.isFinite(hours) || hours <= 0) return "invalid";
  const exact = hours * 60;
  if (exact < MIN_APPOINTMENT_MINUTES - 1e-9 || exact > MAX_APPOINTMENT_MINUTES + 1e-9) return "invalid";
  return Math.round(exact);
}

/** Value posted as `serviceDuration`: integer minutes, empty, or "invalid". */
export function minutesFieldFromParts(amount: string, unit: string): string {
  const parsedUnit = parseServiceDurationUnit(unit);
  if (!amount.trim()) return "";
  if (!parsedUnit) return "invalid";
  const parsed = serviceDurationToMinutes(amount, parsedUnit);
  if (parsed == null) return "";
  if (parsed === "invalid") return "invalid";
  return String(parsed);
}

export function serviceMinutesForAppointment(durationMin: number | null | undefined): number | null {
  if (typeof durationMin !== "number" || !Number.isInteger(durationMin)) return null;
  if (durationMin < MIN_APPOINTMENT_MINUTES || durationMin > MAX_APPOINTMENT_MINUTES) return null;
  return durationMin;
}

/** Creating a booking copies the service length. Editing keeps the appointment length. */
export function durationAfterServicePick(
  mode: "create" | "edit",
  currentMinutes: number,
  serviceDurationMin: number | null | undefined,
): number {
  if (mode !== "create") return currentMinutes;
  return serviceMinutesForAppointment(serviceDurationMin) ?? currentMinutes;
}
