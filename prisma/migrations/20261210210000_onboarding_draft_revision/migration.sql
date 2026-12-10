-- Optimistic concurrency for onboarding drafts.
-- Additive only. Apply with `npx prisma migrate deploy` after review.
-- This migration is not applied by the application at boot.

ALTER TABLE "OnboardingDraft" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0;
