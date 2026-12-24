import {
  busyWindowOverlapWhere,
  effectiveBusyUntil,
  findClashingAppointment,
  NON_BLOCKING_APPOINTMENT_STATUSES,
  statusBlocksSlot,
  type AvailableWorkerSuggestion,
  type BusyAppointmentRow,
} from "@/lib/appointments";
import { generateSlots, type BusyRange, type Opening } from "@/lib/slots";
import { stayWithinOpenings } from "@/lib/stay";
import { addZonedDays, dayKey, parseDayKey, startOfZonedDay, zonedWeekday } from "@/lib/time";

/**
 * Worker booking decisions shared by every inbound channel.
 * Chat calls this today. Phone AI has no call provider yet; a future phone
 * adapter must use the same plan so the steps do not diverge.
 */
export const BOOKING_CHANNELS = ["web_widget", "phone"] as const;
export type BookingChannel = (typeof BOOKING_CHANNELS)[number];

export const WORKER_ROLES = ["doctor", "barber", "waiter", "table", "room", "other"] as const;
export type WorkerRole = (typeof WORKER_ROLES)[number];

export type WorkerSchedule = {
  id: string;
  position: number;
  customName: string;
  role: string;
  hours: Opening[];
};

export type WorkerOption = {
  id: string;
  name: string;
  role: string;
  roleLabel: string;
  day: string;
};

export function bookingChannel(channel: string): BookingChannel {
  return channel === "phone" ? "phone" : "web_widget";
}

export function defaultWorkerLabel(locale: "ro" | "en", position: number) {
  return locale === "en" ? `Worker ${position}` : `Lucrător ${position}`;
}

export function isAutoWorkerName(name: string, position: number) {
  const trimmed = name.trim();
  return (
    trimmed === "" ||
    trimmed === defaultWorkerLabel("ro", position) ||
    trimmed === defaultWorkerLabel("en", position)
  );
}

export function workerDisplayName(worker: { customName: string; position: number }, locale: "ro" | "en") {
  const custom = worker.customName.trim();
  if (!custom || isAutoWorkerName(custom, worker.position)) return defaultWorkerLabel(locale, worker.position);
  return custom;
}

export function nextWorkerPosition(positions: number[]) {
  return positions.reduce((max, value) => (value > max ? value : max), 0) + 1;
}

export const WORKER_ROLE_MAX = 60;

const WORKER_ROLE_LABELS: Record<"en" | "ro", Record<WorkerRole, string>> = {
  en: {
    doctor: "Doctor",
    barber: "Barber",
    waiter: "Waiter",
    table: "Table",
    room: "Room",
    other: "Other",
  },
  ro: {
    doctor: "Doctor",
    barber: "Frizer",
    waiter: "Ospătar",
    table: "Masă",
    room: "Cameră",
    other: "Altul",
  },
};

export function isWorkerRole(value: string): value is WorkerRole {
  return (WORKER_ROLES as readonly string[]).includes(value);
}

/** Trim, drop control characters, and cap the length. The stored role is plain text. */
export function sanitizeWorkerRoleText(value: unknown): string {
  return String(value ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, WORKER_ROLE_MAX);
}

/**
 * Predefined keys stay as keys. Choosing other with a typed name stores that name.
 * An empty custom name keeps the existing `other` key. Custom text is never rewritten to `other`.
 */
export function normalizeWorkerRole(role: unknown, customRole?: unknown): string | null {
  const selected = sanitizeWorkerRoleText(role);
  const hasCustom = customRole !== undefined;
  const typed = hasCustom ? sanitizeWorkerRoleText(customRole) : "";
  if (hasCustom && (selected === "other" || selected === "")) {
    if (!typed) return selected === "other" ? "other" : null;
    return typed;
  }
  if (isWorkerRole(selected)) return selected;
  if (!selected) return null;
  return selected;
}

/** Editing a custom role reopens Altul / Other with the typed name filled in. */
export function workerRoleEditorState(role: string | null | undefined): { role: WorkerRole; custom: string } {
  const value = sanitizeWorkerRoleText(role ?? "");
  if (!value || value === "other") return { role: "other", custom: "" };
  if (isWorkerRole(value)) return { role: value, custom: "" };
  return { role: "other", custom: value };
}

export function workerRoleLabel(role: string, locale: "ro" | "en") {
  const labels = WORKER_ROLE_LABELS[locale];
  if (isWorkerRole(role)) return labels[role];
  const custom = sanitizeWorkerRoleText(role);
  return custom || labels.other;
}

/** Seven weekdays. A missing row stays closed so an incomplete schedule is not treated as open. */
export function weekForWorker(rules: Opening[]): Opening[] {
  return [0, 1, 2, 3, 4, 5, 6].map((day) => {
    const rule = rules.find((item) => item.dayOfWeek === day);
    return {
      dayOfWeek: day,
      enabled: rule?.enabled ?? false,
      startMin: rule?.startMin ?? 9 * 60,
      endMin: rule?.endMin ?? 17 * 60,
    };
  });
}

export function openingsAreOrdered(openings: { enabled: boolean; startMin: number; endMin: number }[]) {
  return openings.every((day) => !day.enabled || day.endMin > day.startMin);
}

export function appointmentClashWhere(input: {
  tenantId: string;
  startsAt: Date;
  endsAt: Date;
  busyUntil?: Date;
  ignoreId?: string;
  workerId?: string | null;
}) {
  const candidateEnd = input.busyUntil ?? input.endsAt;
  return {
    tenantId: input.tenantId,
    status: { notIn: [...NON_BLOCKING_APPOINTMENT_STATUSES] },
    ...(input.ignoreId ? { id: { not: input.ignoreId } } : {}),
    AND: [
      busyWindowOverlapWhere(input.startsAt, candidateEnd),
      ...(input.workerId ? [{ OR: [{ workerId: input.workerId }, { workerId: null }] }] : []),
    ],
  };
}

function fold(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

const WEEKDAYS: { day: number; words: string[] }[] = [
  { day: 1, words: ["luni", "monday"] },
  { day: 2, words: ["marti", "tuesday"] },
  { day: 3, words: ["miercuri", "wednesday"] },
  { day: 4, words: ["joi", "thursday"] },
  { day: 5, words: ["vineri", "friday"] },
  { day: 6, words: ["sambata", "saturday"] },
  { day: 0, words: ["duminica", "sunday"] },
];

/** Day the visitor named, as YYYY-MM-DD in the business timezone. */
export function parseBookingDay(text: string, now: Date, timeZone: string) {
  const iso = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso && parseDayKey(iso[1], timeZone)) return iso[1];
  const folded = fold(text);
  if (/\b(azi|astazi|today)\b/.test(folded)) return dayKey(now, timeZone);
  if (/\b(maine|tomorrow)\b/.test(folded)) return dayKey(addZonedDays(startOfZonedDay(now, timeZone), 1, timeZone), timeZone);
  for (const entry of WEEKDAYS) {
    if (!entry.words.some((word) => new RegExp(`\\b${word}\\b`).test(folded))) continue;
    const today = zonedWeekday(now, timeZone);
    const delta = (entry.day - today + 7) % 7;
    return dayKey(addZonedDays(startOfZonedDay(now, timeZone), delta, timeZone), timeZone);
  }
  return null;
}

const ROLE_TOKENS = new Set([
  "doctor",
  "frizer",
  "barber",
  "waiter",
  "ospatar",
  "table",
  "masa",
  "worker",
  "lucrator",
]);

/** Match a spoken name such as "doctor Felix" against the worker's display name. */
export function matchWorkerByText(text: string, workers: { id: string; name: string }[]) {
  const folded = fold(text);
  const ranked = [...workers].sort((a, b) => b.name.length - a.name.length);
  for (const worker of ranked) {
    const name = fold(worker.name);
    if (name.length >= 2 && folded.includes(name)) return worker.id;
    const tokens = name.split(/\s+/).filter((token) => token.length >= 3 && !ROLE_TOKENS.has(token));
    if (tokens.length > 0 && tokens.every((token) => folded.includes(token))) return worker.id;
  }
  return null;
}

/** Unassigned bookings block every worker, the same way a chosen worker's slot list does. */
export function busyRangesForWorker(
  workerId: string,
  rows: { workerId: string | null; startsAt: Date; endsAt: Date; busyUntil?: Date | null; status?: string }[],
) {
  return rows
    .filter((row) => (row.status == null || statusBlocksSlot(row.status)) && (row.workerId === workerId || row.workerId == null))
    .map((row) => ({ startsAt: row.startsAt, endsAt: effectiveBusyUntil(row) }));
}

/**
 * Workers who are open for `[startsAt, endsAt]` (aligned with endsAt) and have no
 * blocking clash over `[startsAt, busyUntil]` (respecting post-service buffers).
 */
export function findAvailableWorkersForRange(input: {
  workers: readonly WorkerSchedule[];
  busyAppointments: readonly BusyAppointmentRow[];
  startsAt: Date;
  endsAt: Date;
  busyUntil?: Date;
  timezone: string;
  locale: "ro" | "en";
  excludeWorkerId?: string | null;
  ignoreAppointmentId?: string;
  keepLegacyDuration?: boolean;
}): AvailableWorkerSuggestion[] {
  const candidateBusyUntil = input.busyUntil ?? input.endsAt;
  const available: AvailableWorkerSuggestion[] = [];
  for (const worker of input.workers) {
    if (input.excludeWorkerId && worker.id === input.excludeWorkerId) continue;
    const fits = stayWithinOpenings({
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      timezone: input.timezone,
      openings: weekForWorker(worker.hours),
      minMinutes: input.keepLegacyDuration ? 1 : undefined,
    });
    if (!fits) continue;
    const clash = findClashingAppointment({
      busyAppointments: input.busyAppointments,
      startsAt: input.startsAt,
      busyUntil: candidateBusyUntil,
      workerId: worker.id,
      ignoreAppointmentId: input.ignoreAppointmentId,
    });
    if (clash) continue;
    available.push({
      id: worker.id,
      name: workerDisplayName(worker, input.locale),
      role: worker.role,
      roleLabel: workerRoleLabel(worker.role, input.locale),
    });
  }
  return available;
}

export function availableWorkersForDay(input: {
  workers: WorkerSchedule[];
  day: string;
  timezone: string;
  slotMinutes: number;
  bufferMinutes?: number;
  busyByWorkerId: Record<string, BusyRange[]>;
  now: Date;
  locale: "ro" | "en";
}) {
  const start = parseDayKey(input.day, input.timezone);
  if (!start) return [];
  const weekday = zonedWeekday(start, input.timezone);
  const end = addZonedDays(start, 1, input.timezone);
  const options: WorkerOption[] = [];
  for (const worker of input.workers) {
    const openings = weekForWorker(worker.hours);
    const rule = openings.find((item) => item.dayOfWeek === weekday);
    if (!rule?.enabled || rule.endMin <= rule.startMin) continue;
    const slots = generateSlots({
      from: start,
      to: end,
      timezone: input.timezone,
      slotMinutes: input.slotMinutes,
      bufferMinutes: input.bufferMinutes,
      openings,
      busy: input.busyByWorkerId[worker.id] ?? [],
      now: input.now,
    });
    if (slots.length === 0) continue;
    options.push({
      id: worker.id,
      name: workerDisplayName(worker, input.locale),
      role: worker.role,
      roleLabel: workerRoleLabel(worker.role, input.locale),
      day: input.day,
    });
  }
  return options;
}

export type BookingPlan =
  | { channel: BookingChannel; action: "business_slots" }
  | { channel: BookingChannel; action: "ask_day" }
  | { channel: BookingChannel; action: "choose_worker"; day: string; workers: WorkerOption[] }
  | { channel: BookingChannel; action: "worker_slots"; day: string; workerId: string }
  | { channel: BookingChannel; action: "book"; day: string | null; workerId: string | null; startsAt: string };

/**
 * Same steps for chat and phone. The channel is only recorded on the plan
 * so the saved appointment can name its source.
 */
export function planWorkerBooking(input: {
  channel: BookingChannel;
  hasWorkers: boolean;
  day: string | null;
  workerId: string | null;
  startsAt: string | null;
  workersForDay: WorkerOption[];
}): BookingPlan {
  const channel = input.channel;
  if (!input.hasWorkers) {
    if (input.startsAt) return { channel, action: "book", day: input.day, workerId: null, startsAt: input.startsAt };
    return { channel, action: "business_slots" };
  }
  if (!input.day) return { channel, action: "ask_day" };
  if (input.startsAt && input.workerId) {
    return { channel, action: "book", day: input.day, workerId: input.workerId, startsAt: input.startsAt };
  }
  const known = input.workersForDay.some((worker) => worker.id === input.workerId);
  if (!input.workerId || !known) {
    return { channel, action: "choose_worker", day: input.day, workers: input.workersForDay };
  }
  return { channel, action: "worker_slots", day: input.day, workerId: input.workerId };
}
