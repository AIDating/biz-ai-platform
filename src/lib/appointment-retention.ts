import type { PrismaClient } from "@prisma/client";

/** Appointments are kept until their end is older than this many calendar months. */
export const APPOINTMENT_RETENTION_MONTHS = 3;

/** Rows removed per statement so one cron run does not delete the table in a single lock. */
export const APPOINTMENT_RETENTION_BATCH_SIZE = 200;

/** Safety cap for one invocation. A later daily run continues any remainder. */
export const APPOINTMENT_RETENTION_MAX_BATCHES = 100;

export type AppointmentRetentionResult = {
  deleted: number;
  batches: number;
  cutoff: Date;
  truncated: boolean;
};

export type AppointmentRetentionStore = {
  findExpiredIds(cutoff: Date, limit: number): Promise<readonly string[]>;
  deleteByIds(ids: readonly string[], cutoff: Date): Promise<number>;
};

/**
 * UTC instant that is `months` calendar months before `now`.
 * The day of month is clamped to the last day of the target month
 * (31 May minus three months is 28 or 29 February).
 */
export function appointmentRetentionCutoff(
  now: Date,
  months: number = APPOINTMENT_RETENTION_MONTHS,
): Date {
  assertValidDate(now, "appointment retention cutoff requires a valid Date");
  if (!Number.isInteger(months) || months < 0) {
    throw new TypeError("appointment retention months must be a non-negative integer");
  }

  const targetMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1));
  const daysInTargetMonth = new Date(
    Date.UTC(targetMonth.getUTCFullYear(), targetMonth.getUTCMonth() + 1, 0),
  ).getUTCDate();

  return new Date(
    Date.UTC(
      targetMonth.getUTCFullYear(),
      targetMonth.getUTCMonth(),
      Math.min(now.getUTCDate(), daysInTargetMonth),
      now.getUTCHours(),
      now.getUTCMinutes(),
      now.getUTCSeconds(),
      now.getUTCMilliseconds(),
    ),
  );
}

/**
 * Deletes appointments whose `endsAt` is strictly before the cutoff.
 * Only `Appointment` rows are removed. Client, visitor, worker, conversation,
 * and tenant rows stay. NotificationLog rows stay; the database sets
 * `appointmentId` to null (`ON DELETE SET NULL`).
 * Running again after a finished purge deletes nothing.
 */
export async function purgeExpiredAppointments(options: {
  store: AppointmentRetentionStore;
  /** Used when `cutoff` is omitted. Defaults to the current time. */
  now?: Date;
  /** Used when `cutoff` is omitted. Defaults to three calendar months. */
  months?: number;
  /** Exact cutoff. Tests and callers can inject this instead of a clock. */
  cutoff?: Date;
  batchSize?: number;
  maxBatches?: number;
  log?: (result: AppointmentRetentionResult) => void;
}): Promise<AppointmentRetentionResult> {
  const cutoff =
    options.cutoff ??
    appointmentRetentionCutoff(options.now ?? new Date(), options.months);
  assertValidDate(cutoff, "appointment retention cutoff requires a valid Date");

  const batchSize = options.batchSize ?? APPOINTMENT_RETENTION_BATCH_SIZE;
  const maxBatches = options.maxBatches ?? APPOINTMENT_RETENTION_MAX_BATCHES;
  if (!Number.isInteger(batchSize) || batchSize < 1) {
    throw new TypeError("batchSize must be a positive integer");
  }
  if (!Number.isInteger(maxBatches) || maxBatches < 1) {
    throw new TypeError("maxBatches must be a positive integer");
  }

  const log = options.log ?? logAppointmentRetention;
  let deleted = 0;
  let batches = 0;

  while (batches < maxBatches) {
    const ids = await options.store.findExpiredIds(cutoff, batchSize);
    if (ids.length === 0) break;

    const count = await options.store.deleteByIds(ids, cutoff);
    batches += 1;
    deleted += count;
    if (count === 0) {
      // A concurrent run may have deleted this batch already. That is success.
      // If the same ids are still expired, the delete is stuck and must stop.
      const stillExpired = new Set(await options.store.findExpiredIds(cutoff, batchSize));
      if (ids.some((id) => stillExpired.has(id))) {
        const stalled: AppointmentRetentionResult = {
          deleted,
          batches,
          cutoff,
          truncated: true,
        };
        log(stalled);
        throw new Error("Appointment retention stopped: a batch matched rows but deleted none.");
      }
      continue;
    }
    if (ids.length < batchSize) break;
  }

  let truncated = false;
  if (batches >= maxBatches) {
    const more = await options.store.findExpiredIds(cutoff, 1);
    truncated = more.length > 0;
  }

  const result: AppointmentRetentionResult = { deleted, batches, cutoff, truncated };
  log(result);
  return result;
}

export function logAppointmentRetention(result: AppointmentRetentionResult) {
  console.info(
    JSON.stringify({
      event: "appointment_retention",
      deleted: result.deleted,
      batches: result.batches,
      cutoff: result.cutoff.toISOString(),
      truncated: result.truncated,
    }),
  );
}

/**
 * Prisma adapter. Queries and deletes `Appointment` only.
 * `endsAt` is repeated on the delete so a row whose end moved forward is kept.
 * Related NotificationLog rows are not deleted; their appointment foreign key
 * is `ON DELETE SET NULL`. Clients, visitors, workers, and conversations have
 * no delete cascade from an appointment.
 */
export function prismaAppointmentRetentionStore(db: PrismaClient): AppointmentRetentionStore {
  return {
    async findExpiredIds(cutoff, limit) {
      const rows = await db.appointment.findMany({
        where: { endsAt: { lt: cutoff } },
        select: { id: true },
        orderBy: [{ endsAt: "asc" }, { id: "asc" }],
        take: limit,
      });
      return rows.map((row) => row.id);
    },
    async deleteByIds(ids, cutoff) {
      if (ids.length === 0) return 0;
      const result = await db.appointment.deleteMany({
        where: {
          id: { in: [...ids] },
          endsAt: { lt: cutoff },
        },
      });
      return result.count;
    },
  };
}

function assertValidDate(value: Date, message: string) {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new TypeError(message);
  }
}
