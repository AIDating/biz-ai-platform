-- Workers who take appointments, each with their own weekly hours.
-- Additive only. Apply with `npx prisma migrate deploy` after review.
-- This migration is not applied by the application at boot.
-- The older runtime index Appointment_no_double_book is replaced in
-- src/lib/db.ts ensureConstraints once this column exists.

CREATE TABLE "Worker" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "customName" TEXT NOT NULL DEFAULT '',
    "role" TEXT NOT NULL DEFAULT 'other',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Worker_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WorkerHours" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "workerId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "WorkerHours_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Appointment" ADD COLUMN "workerId" TEXT;

CREATE UNIQUE INDEX "Worker_tenantId_position_key" ON "Worker"("tenantId", "position");
CREATE INDEX "Worker_tenantId_idx" ON "Worker"("tenantId");
CREATE UNIQUE INDEX "WorkerHours_workerId_dayOfWeek_key" ON "WorkerHours"("workerId", "dayOfWeek");
CREATE INDEX "WorkerHours_tenantId_idx" ON "WorkerHours"("tenantId");
CREATE INDEX "Appointment_tenantId_workerId_startsAt_idx" ON "Appointment"("tenantId", "workerId", "startsAt");
CREATE INDEX "Appointment_workerId_idx" ON "Appointment"("workerId");

CREATE UNIQUE INDEX "Appointment_no_double_book_unassigned" ON "Appointment"("tenantId", "startsAt") WHERE "status" <> 'cancelled' AND "workerId" IS NULL;
CREATE UNIQUE INDEX "Appointment_no_double_book_worker" ON "Appointment"("tenantId", "workerId", "startsAt") WHERE "status" <> 'cancelled' AND "workerId" IS NOT NULL;

ALTER TABLE "Worker" ADD CONSTRAINT "Worker_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerHours" ADD CONSTRAINT "WorkerHours_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkerHours" ADD CONSTRAINT "WorkerHours_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "Worker"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "Worker"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
