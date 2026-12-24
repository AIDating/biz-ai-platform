-- RedLine v1.1 Etapa 1 (Baza de recepție): payment state and post-service buffer.
-- Additive only: zero drops, zero renames, zero destructive changes, zero row rewrites.
-- Keep Appointment.status and Appointment.paymentStatus as flexible TEXT columns (no enums/CHECKs).
-- Apply with `npx prisma migrate deploy` after review, followed by `npx tsx prisma/ensure.ts`
-- so the partial unique index excludes both 'cancelled' and 'no_show'.

ALTER TABLE "AgentProfile" ADD COLUMN "defaultBufferMinutes" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Appointment" ADD COLUMN "paymentStatus" TEXT NOT NULL DEFAULT 'unpaid';
ALTER TABLE "Appointment" ADD COLUMN "bufferMinutes" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Appointment" ADD COLUMN "busyUntil" TIMESTAMP(3);
