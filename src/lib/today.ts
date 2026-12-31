import {
  ACTIVE_TODAY_APPOINTMENT_STATUSES,
  effectiveBusyUntil,
  normalizeAppointmentStatus,
  normalizePaymentStatus,
  statusCountsAsTodayActive,
  type AppointmentPaymentStatus,
  type AppointmentStatus,
} from "@/lib/appointments";
import { workerDisplayName } from "@/lib/booking-plan";
import { formatStaySpan, overlapsRange, stayDayCount } from "@/lib/stay";
import { annotateAppointmentsWithBlock } from "@/lib/clients";
import { tenantDb } from "@/lib/tenant-db";
import { addZonedDays, dayKey, formatTime, formatWhen, startOfZonedDay } from "@/lib/time";

export type TodayBoardItem = {
  id: string;
  clientName: string;
  clientPhone: string;
  clientEmail?: string;
  visitorId?: string | null;
  clientBlocked?: boolean;
  service: string;
  workerId: string | null;
  workerName: string;
  status: AppointmentStatus;
  paymentStatus: AppointmentPaymentStatus;
  bufferMinutes: number;
  startsAt: string;
  endsAt: string;
  busyUntil: string;
  timeLabel: string;
  stayLabel: string;
  whenLabel: string;
};

export type TodayBoard = {
  timezone: string;
  date: string;
  timeline: TodayBoardItem[];
  arrivals: TodayBoardItem[];
  unconfirmed: TodayBoardItem[];
  unpaid: TodayBoardItem[];
};

export type TodayBoardSource = {
  id: string;
  clientName: string;
  clientPhone?: string;
  clientEmail?: string;
  visitorId?: string | null;
  clientBlocked?: boolean;
  service: string;
  workerId: string | null;
  workerName: string;
  status: string;
  paymentStatus: string;
  bufferMinutes: number;
  startsAt: Date | string;
  endsAt: Date | string;
  busyUntil?: Date | string | null;
  timeLabel?: string;
  stayLabel?: string;
  whenLabel?: string;
};

function asDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function toItem(row: TodayBoardSource): TodayBoardItem {
  const startsAt = asDate(row.startsAt);
  const endsAt = asDate(row.endsAt);
  const busyUntil = row.busyUntil ? asDate(row.busyUntil) : endsAt;
  return {
    id: row.id,
    clientName: row.clientName,
    clientPhone: row.clientPhone ?? "",
    clientEmail: row.clientEmail ?? "",
    visitorId: row.visitorId ?? null,
    clientBlocked: Boolean(row.clientBlocked),
    service: row.service,
    workerId: row.workerId,
    workerName: row.workerName,
    status: normalizeAppointmentStatus(row.status),
    paymentStatus: normalizePaymentStatus(row.paymentStatus),
    bufferMinutes: row.bufferMinutes ?? 0,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    busyUntil: busyUntil.toISOString(),
    timeLabel: row.timeLabel ?? "",
    stayLabel: row.stayLabel ?? "",
    whenLabel: row.whenLabel ?? row.timeLabel ?? "",
  };
}

/**
 * Split today's reception work into the operational lists used by the
 * Command Center and the calendar Today tab. Pure — no database access.
 */
export function categorizeTodayBoard(
  rows: readonly TodayBoardSource[],
  now: Date,
): Pick<TodayBoard, "timeline" | "arrivals" | "unconfirmed" | "unpaid"> {
  const items = rows.map(toItem).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const timeline = items.filter((item) => statusCountsAsTodayActive(item.status));
  const arrivals = timeline.filter((item) => {
    if (item.status === "completed") return false;
    return new Date(item.startsAt).getTime() >= now.getTime();
  });
  const unconfirmed = timeline.filter((item) => item.status === "booked");
  const unpaid = items.filter((item) => {
    if (item.paymentStatus !== "unpaid") return false;
    if (item.status === "cancelled" || item.status === "no_show") return false;
    return item.status === "completed" || new Date(item.endsAt).getTime() <= now.getTime();
  });
  return { timeline, arrivals, unconfirmed, unpaid };
}

export async function loadTodayBoard(tenantId: string, locale: "ro" | "en"): Promise<TodayBoard | null> {
  const db = tenantDb(tenantId);
  const agent = await db.agentProfile.findFirst();
  if (!agent) return null;
  const timezone = agent.timezone;
  const start = startOfZonedDay(new Date(), timezone);
  const end = addZonedDays(start, 1, timezone);
  const lookback = addZonedDays(start, -7, timezone);

  const [loadedTodayRows, loadedUnpaidRows] = await Promise.all([
    db.appointment.findMany({
      where: {
        status: { in: [...ACTIVE_TODAY_APPOINTMENT_STATUSES, "cancelled", "no_show"] },
        ...overlapsRange(start, end),
      },
      include: { worker: true },
      orderBy: { startsAt: "asc" },
    }),
    db.appointment.findMany({
      where: {
        paymentStatus: "unpaid",
        status: { notIn: ["cancelled", "no_show"] },
        endsAt: { lte: new Date() },
        startsAt: { gte: lookback },
      },
      include: { worker: true },
      orderBy: { endsAt: "desc" },
      take: 20,
    }),
  ]);
  const [todayRows, unpaidRows] = await Promise.all([
    annotateAppointmentsWithBlock(tenantId, loadedTodayRows),
    annotateAppointmentsWithBlock(tenantId, loadedUnpaidRows),
  ]);

  const byId = new Map<string, TodayBoardSource>();
  for (const row of [...todayRows, ...unpaidRows]) {
    const stayDays = stayDayCount(row.startsAt, row.endsAt, timezone);
    byId.set(row.id, {
      id: row.id,
      clientName: row.clientName,
      clientPhone: row.clientPhone,
      clientEmail: row.clientEmail,
      visitorId: row.visitorId,
      clientBlocked: row.clientBlocked,
      service: row.service,
      workerId: row.workerId,
      workerName: row.worker ? workerDisplayName(row.worker, locale) : "",
      status: row.status,
      paymentStatus: row.paymentStatus,
      bufferMinutes: row.bufferMinutes ?? 0,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      busyUntil: effectiveBusyUntil(row),
      timeLabel: formatTime(row.startsAt, timezone, locale),
      stayLabel: stayDays ? formatStaySpan(row.startsAt, row.endsAt, timezone, locale) : "",
      whenLabel:
        stayDays || dayKey(row.startsAt, timezone) !== dayKey(start, timezone)
          ? formatWhen(row.startsAt, timezone, locale)
          : formatTime(row.startsAt, timezone, locale),
    });
  }

  const categorized = categorizeTodayBoard([...byId.values()], new Date());
  const todayIds = new Set(todayRows.map((row) => row.id));
  return {
    timezone,
    date: dayKey(start, timezone),
    timeline: categorized.timeline.filter((item) => todayIds.has(item.id)),
    arrivals: categorized.arrivals.filter((item) => todayIds.has(item.id)),
    unconfirmed: categorized.unconfirmed.filter((item) => todayIds.has(item.id)),
    unpaid: categorized.unpaid,
  };
}
