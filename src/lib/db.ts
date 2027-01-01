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
 * One active booking per start for each worker. Unassigned rows are not unique:
 * clearing a worker (ON DELETE SET NULL) must keep every appointment, even when
 * two workers shared a start. New overlaps are rejected in the booking transaction.
 * Cancelled and no_show rows are excluded so a worker's slot can be booked again.
 */
export async function ensureConstraints() {
  await basePrisma.$executeRawUnsafe(`DROP INDEX IF EXISTS "Appointment_no_double_book"`);
  await basePrisma.$executeRawUnsafe(`DROP INDEX IF EXISTS "Appointment_no_double_book_unassigned"`);
  await basePrisma.$executeRawUnsafe(`DROP INDEX IF EXISTS "Appointment_unassigned_startsAt_idx"`);
  await basePrisma.$executeRawUnsafe(`DROP INDEX IF EXISTS "Appointment_no_double_book_worker"`);
  await basePrisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "Appointment_unassigned_startsAt_idx" ON "Appointment"("tenantId", "startsAt") WHERE "status" NOT IN ('cancelled', 'no_show') AND "workerId" IS NULL`,
  );
  await basePrisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "Appointment_no_double_book_worker" ON "Appointment"("tenantId", "workerId", "startsAt") WHERE "status" NOT IN ('cancelled', 'no_show') AND "workerId" IS NOT NULL`,
  );
}
