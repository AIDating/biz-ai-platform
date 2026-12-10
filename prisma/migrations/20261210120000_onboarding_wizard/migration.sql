-- Onboarding wizard draft and redacted admin log.
-- Additive only. Apply with `npx prisma migrate deploy` after review.
-- This migration is not applied by the application at boot.

CREATE TABLE "OnboardingDraft" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sessionKey" TEXT NOT NULL DEFAULT '',
    "correlationId" TEXT NOT NULL DEFAULT '',
    "stepId" TEXT NOT NULL,
    "furthestId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "dataJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OnboardingDraft_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OnboardingDraft_tenantId_key" ON "OnboardingDraft"("tenantId");

ALTER TABLE "OnboardingDraft" ADD CONSTRAINT "OnboardingDraft_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "OnboardingLogEvent" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sessionKey" TEXT NOT NULL,
    "correlationId" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "stepId" TEXT NOT NULL DEFAULT '',
    "payloadJson" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OnboardingLogEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OnboardingLogEvent_sessionKey_createdAt_idx" ON "OnboardingLogEvent"("sessionKey", "createdAt");
CREATE INDEX "OnboardingLogEvent_stepId_createdAt_idx" ON "OnboardingLogEvent"("stepId", "createdAt");
CREATE INDEX "OnboardingLogEvent_severity_createdAt_idx" ON "OnboardingLogEvent"("severity", "createdAt");
CREATE INDEX "OnboardingLogEvent_tenantId_createdAt_idx" ON "OnboardingLogEvent"("tenantId", "createdAt");

ALTER TABLE "OnboardingLogEvent" ADD CONSTRAINT "OnboardingLogEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
