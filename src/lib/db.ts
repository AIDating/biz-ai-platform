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

  const existing = await basePrisma.$queryRawUnsafe<Array<{ indexname: string; indexdef: string }>>(
    `SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = current_schema() AND indexname IN ('Appointment_unassigned_startsAt_idx', 'Appointment_no_double_book_worker')`,
  );
  const byName = new Map(existing.map((row) => [row.indexname, row.indexdef]));

  const desired: Array<{ name: string; createSql: string }> = [
    {
      name: "Appointment_unassigned_startsAt_idx",
      createSql: `CREATE INDEX IF NOT EXISTS "Appointment_unassigned_startsAt_idx" ON "Appointment"("tenantId", "startsAt") WHERE "status" NOT IN ('cancelled', 'no_show') AND "workerId" IS NULL`,
    },
    {
      name: "Appointment_no_double_book_worker",
      createSql: `CREATE UNIQUE INDEX IF NOT EXISTS "Appointment_no_double_book_worker" ON "Appointment"("tenantId", "workerId", "startsAt") WHERE "status" NOT IN ('cancelled', 'no_show') AND "workerId" IS NOT NULL`,
    },
  ];

  for (const index of desired) {
    const currentDef = byName.get(index.name);
    if (!currentDef) {
      await basePrisma.$executeRawUnsafe(index.createSql);
      continue;
    }
    if (currentDef.includes("'no_show'")) continue;
    // Recreate inside one transaction so a failed CREATE rolls back and keeps the previous index.
    await basePrisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`DROP INDEX IF EXISTS "${index.name}"`);
      await tx.$executeRawUnsafe(index.createSql);
    });
  }
}
