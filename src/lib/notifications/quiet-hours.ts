import { zonedParts } from "@/lib/time";
import type { QuietHoursSettings } from "@/lib/notifications/config";

function timeToMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

/** True when `now` falls inside the tenant quiet-hours window (may cross midnight). */
export function isWithinQuietHours(now: Date, timeZone: string, quietHours: QuietHoursSettings): boolean {
  if (!quietHours.enabled) return false;
  const start = timeToMinutes(quietHours.start);
  const end = timeToMinutes(quietHours.end);
  if (start == null || end == null || start === end) return false;
  const parts = zonedParts(now, timeZone);
  const current = parts.hour * 60 + parts.minute;
  if (start < end) return current >= start && current < end;
  return current >= start || current < end;
}
