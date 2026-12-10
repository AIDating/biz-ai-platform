import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const basePrisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = basePrisma;
}

/**
 * Partial unique indexes: one active booking per start for the business when
 * no worker is set, and one active booking per start for each worker.
 * Cancelled rows are excluded so the slot can be booked again.
 * Application code also rejects overlapping ranges (see src/lib/booking.ts).
 * The workerId column must exist first; otherwise this is skipped by the caller.
 */
export async function ensureConstraints() {
  await basePrisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "Appointment_no_double_book_unassigned" ON "Appointment"("tenantId", "startsAt") WHERE "status" <> 'cancelled' AND "workerId" IS NULL`,
  );
  await basePrisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "Appointment_no_double_book_worker" ON "Appointment"("tenantId", "workerId", "startsAt") WHERE "status" <> 'cancelled' AND "workerId" IS NOT NULL`,
  );
  await basePrisma.$executeRawUnsafe(`DROP INDEX IF EXISTS "Appointment_no_double_book"`);
}
