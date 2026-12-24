import { stayDayCount } from "@/lib/stay";
import { formatTime } from "@/lib/time";

/**
 * Centralized reception rules for RedLine v1.1+.
 *
 * `Appointment.status` and `Appointment.paymentStatus` remain flexible TEXT
 * columns in Postgres (no rigid enums or CHECK constraints). Adjust workflow
 * statuses, allowed transitions, slot-blocking behavior, payment states, or
 * post-service buffer defaults here in one place without database migrations.
 */

export const APPOINTMENT_STATUSES = [
  "booked",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
  "no_show",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const DEFAULT_APPOINTMENT_STATUS: AppointmentStatus = "booked";

export type AppointmentBadgeTone = "neutral" | "good" | "warn" | "bad";

export type AppointmentStatusMeta = {
  /** Whether this status occupies the time slot and blocks overlapping bookings. */
  blocksSlot: boolean;
  /** Whether this status counts toward active daily operational KPIs (e.g. Command Center "Today"). */
  countsAsTodayActive: boolean;
  /** Default visual badge tone for compact status indicators. */
  badgeTone: AppointmentBadgeTone;
  /** Workflow statuses reception can move to from this state. Self-transitions are always allowed. */
  allowedTransitions: readonly AppointmentStatus[];
};

export const APPOINTMENT_STATUS_META: Record<AppointmentStatus, AppointmentStatusMeta> = {
  booked: {
    blocksSlot: true,
    countsAsTodayActive: true,
    badgeTone: "warn",
    allowedTransitions: ["confirmed", "in_progress", "completed", "cancelled", "no_show"],
  },
  confirmed: {
    blocksSlot: true,
    countsAsTodayActive: true,
    badgeTone: "neutral",
    allowedTransitions: ["booked", "in_progress", "completed", "cancelled", "no_show"],
  },
  in_progress: {
    blocksSlot: true,
    countsAsTodayActive: true,
    badgeTone: "warn",
    allowedTransitions: ["confirmed", "completed", "cancelled", "no_show"],
  },
  completed: {
    blocksSlot: true,
    countsAsTodayActive: true,
    badgeTone: "good",
    allowedTransitions: ["in_progress", "confirmed", "booked"],
  },
  cancelled: {
    blocksSlot: false,
    countsAsTodayActive: false,
    badgeTone: "bad",
    allowedTransitions: ["booked", "confirmed"],
  },
  no_show: {
    blocksSlot: false,
    countsAsTodayActive: false,
    badgeTone: "bad",
    allowedTransitions: ["booked", "confirmed", "in_progress"],
  },
};

export const BLOCKING_APPOINTMENT_STATUSES = APPOINTMENT_STATUSES.filter(
  (status) => APPOINTMENT_STATUS_META[status].blocksSlot,
);

export const NON_BLOCKING_APPOINTMENT_STATUSES = APPOINTMENT_STATUSES.filter(
  (status) => !APPOINTMENT_STATUS_META[status].blocksSlot,
);

export const ACTIVE_TODAY_APPOINTMENT_STATUSES = APPOINTMENT_STATUSES.filter(
  (status) => APPOINTMENT_STATUS_META[status].countsAsTodayActive,
);

export function isAppointmentStatus(value: unknown): value is AppointmentStatus {
  return typeof value === "string" && (APPOINTMENT_STATUSES as readonly string[]).includes(value);
}

export function normalizeAppointmentStatus(value: unknown): AppointmentStatus {
  return isAppointmentStatus(value) ? value : DEFAULT_APPOINTMENT_STATUS;
}

/**
 * Unknown future TEXT statuses default to blocking slots until explicitly
 * listed as non-blocking, preventing accidental double-booking.
 */
export function statusBlocksSlot(status: string): boolean {
  return !(NON_BLOCKING_APPOINTMENT_STATUSES as readonly string[]).includes(status);
}

export function statusCountsAsTodayActive(status: string): boolean {
  return (ACTIVE_TODAY_APPOINTMENT_STATUSES as readonly string[]).includes(status);
}

export function allowedStatusTransitions(from: string): readonly AppointmentStatus[] {
  if (!isAppointmentStatus(from)) return APPOINTMENT_STATUSES;
  return APPOINTMENT_STATUS_META[from].allowedTransitions;
}

export function canTransitionAppointmentStatus(from: string, to: AppointmentStatus): boolean {
  if (from === to) return true;
  if (!isAppointmentStatus(from)) return true;
  return APPOINTMENT_STATUS_META[from].allowedTransitions.includes(to);
}

/** True when moving from a freed slot (cancelled / no_show) back into an active blocking status. */
export function statusReopensSlot(from: string, to: AppointmentStatus): boolean {
  return !statusBlocksSlot(from) && statusBlocksSlot(to);
}

export function statusBadgeTone(status: string): AppointmentBadgeTone {
  if (!isAppointmentStatus(status)) return "neutral";
  return APPOINTMENT_STATUS_META[status].badgeTone;
}

// ---------------------------------------------------------------------------
// Payment status
// ---------------------------------------------------------------------------

export const APPOINTMENT_PAYMENT_STATUSES = ["unpaid", "paid"] as const;
export type AppointmentPaymentStatus = (typeof APPOINTMENT_PAYMENT_STATUSES)[number];

export const DEFAULT_PAYMENT_STATUS: AppointmentPaymentStatus = "unpaid";

export function isAppointmentPaymentStatus(value: unknown): value is AppointmentPaymentStatus {
  return typeof value === "string" && (APPOINTMENT_PAYMENT_STATUSES as readonly string[]).includes(value);
}

export function normalizePaymentStatus(value: unknown): AppointmentPaymentStatus {
  return value === "paid" ? "paid" : DEFAULT_PAYMENT_STATUS;
}

export function togglePaymentStatus(current: string): AppointmentPaymentStatus {
  return normalizePaymentStatus(current) === "paid" ? "unpaid" : "paid";
}

// ---------------------------------------------------------------------------
// Post-service buffer & busyUntil window math
// ---------------------------------------------------------------------------

export const MIN_BUFFER_MINUTES = 0;
export const MAX_BUFFER_MINUTES = 180;
export const BUFFER_MINUTE_PRESETS = [0, 5, 10, 15, 20, 30, 45, 60] as const;

export function parseBufferMinutes(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < MIN_BUFFER_MINUTES || value > MAX_BUFFER_MINUTES) return null;
    return value;
  }
  const text = String(value).trim();
  if (!text || !/^\d+$/.test(text)) return null;
  const numeric = Number(text);
  if (!Number.isInteger(numeric) || numeric < MIN_BUFFER_MINUTES || numeric > MAX_BUFFER_MINUTES) return null;
  return numeric;
}

export function isAcceptedBufferMinutes(value: unknown): boolean {
  return parseBufferMinutes(value) !== null;
}

export function normalizeBufferMinutes(value: unknown): number {
  return parseBufferMinutes(value) ?? 0;
}

/**
 * Buffer used when listing free slots.
 * A named service uses the same resolution as booking. When the service is not
 * known yet, use the longest configured buffer so a later booking cannot reject
 * a slot that listing already offered.
 */
export function resolveListingBufferMinutes(input: {
  services: readonly { name: string; bufferMin?: number | null }[];
  defaultBufferMinutes?: number | null;
  serviceName?: string | null;
  explicitBufferMinutes?: number | null;
}): number {
  const explicit = parseBufferMinutes(input.explicitBufferMinutes);
  if (explicit != null) return explicit;
  const named = findServiceBufferMinutes(input.services, input.serviceName);
  if (named != null) return named;
  const fallback = parseBufferMinutes(input.defaultBufferMinutes) ?? 0;
  if ((input.serviceName ?? "").trim()) return fallback;
  let longest = fallback;
  for (const service of input.services) {
    const value = parseBufferMinutes(service.bufferMin);
    if (value != null && value > longest) longest = value;
  }
  return longest;
}

/** Look up an optional per-service post-service buffer by service name (case-insensitive). */
export function findServiceBufferMinutes(
  services: readonly { name: string; bufferMin?: number | null }[],
  serviceName: string | null | undefined,
): number | null {
  const target = (serviceName ?? "").trim().toLowerCase();
  if (!target) return null;
  const match = services.find((item) => item.name.trim().toLowerCase() === target);
  if (!match || match.bufferMin == null) return null;
  return parseBufferMinutes(match.bufferMin);
}

/**
 * Compute `bufferMinutes` and `busyUntil` (`endsAt + bufferMinutes`).
 * Multi-day stays (1–7 day stays detected by `stayDayCount`) skip the post-service
 * buffer so checkout at e.g. 14:00 never blocks the next guest's check-in at 14:00.
 */
export function resolveAppointmentBuffer(input: {
  startsAt: Date;
  endsAt: Date;
  timeZone?: string;
  defaultBufferMinutes?: number | null;
  serviceBufferMinutes?: number | null;
  explicitBufferMinutes?: number | null;
}): { bufferMinutes: number; busyUntil: Date } {
  const endMs = input.endsAt.getTime();
  if (stayDayCount(input.startsAt, input.endsAt, input.timeZone ?? "UTC") != null) {
    return { bufferMinutes: 0, busyUntil: new Date(endMs) };
  }
  const explicit = parseBufferMinutes(input.explicitBufferMinutes);
  const service = parseBufferMinutes(input.serviceBufferMinutes);
  const fallback = parseBufferMinutes(input.defaultBufferMinutes);
  const bufferMinutes = explicit ?? service ?? fallback ?? 0;
  return {
    bufferMinutes,
    busyUntil: new Date(endMs + bufferMinutes * 60_000),
  };
}

/**
 * Effective end of an appointment's blocked window.
 * Legacy rows with `busyUntil === null` fall back seamlessly to `endsAt`.
 */
export function effectiveBusyUntil(row: { endsAt: Date; busyUntil?: Date | null }): Date {
  if (row.busyUntil && row.busyUntil.getTime() > row.endsAt.getTime()) {
    return row.busyUntil;
  }
  return row.endsAt;
}

/**
 * Prisma filter matching appointments whose `[startsAt, COALESCE(busyUntil, endsAt))`
 * overlaps `[start, end)`.
 */
export function busyWindowOverlapWhere(start: Date, end: Date) {
  return {
    startsAt: { lt: end },
    OR: [{ busyUntil: { gt: start } }, { busyUntil: null, endsAt: { gt: start } }],
  };
}

// ---------------------------------------------------------------------------
// Clash detection & conflict formatting
// ---------------------------------------------------------------------------

export type BusyAppointmentRow = {
  id: string;
  clientName: string;
  service: string;
  startsAt: Date;
  endsAt: Date;
  busyUntil?: Date | null;
  bufferMinutes?: number;
  workerId: string | null;
  status: string;
};

export type AvailableWorkerSuggestion = {
  id: string;
  name: string;
  role: string;
  roleLabel: string;
};

export type ConflictDetails = {
  reason: "conflict" | "hours";
  workerName?: string;
  clash?: {
    clientName: string;
    service: string;
    timeRange: string;
    includesBuffer: boolean;
  };
  availableWorkers: AvailableWorkerSuggestion[];
};

export function findClashingAppointment(input: {
  busyAppointments: readonly BusyAppointmentRow[];
  startsAt: Date;
  busyUntil: Date;
  workerId?: string | null;
  ignoreAppointmentId?: string;
}): BusyAppointmentRow | null {
  for (const row of input.busyAppointments) {
    if (input.ignoreAppointmentId && row.id === input.ignoreAppointmentId) continue;
    if (!statusBlocksSlot(row.status)) continue;
    if (input.workerId && row.workerId !== input.workerId && row.workerId !== null) continue;
    const rowEnd = effectiveBusyUntil(row);
    if (input.startsAt < rowEnd && input.busyUntil > row.startsAt) {
      return row;
    }
  }
  return null;
}

export function formatConflictTimeRange(
  row: { startsAt: Date; endsAt: Date; busyUntil?: Date | null },
  timezone: string,
  locale: "ro" | "en",
): { timeRange: string; includesBuffer: boolean } {
  const effectiveEnd = effectiveBusyUntil(row);
  const includesBuffer = effectiveEnd.getTime() > row.endsAt.getTime();
  const startLabel = formatTime(row.startsAt, timezone, locale);
  const endLabel = formatTime(effectiveEnd, timezone, locale);
  return {
    timeRange: `${startLabel}–${endLabel}`,
    includesBuffer,
  };
}
