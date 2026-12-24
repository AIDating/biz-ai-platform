-- RedLine v1.1 PR 2B (Clients CRM Light): staff-saved client overlay.
-- Additive only: one new table, zero drops, zero renames, zero changes to existing tables.
-- clientKey stays flexible TEXT: 'p:<digits>' | 'e:<lowercase email>' | 'v:<visitorId>'.
-- Rows are created only when reception saves notes, preferences, or a block.

-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "clientKey" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "preferencesJson" TEXT NOT NULL DEFAULT '{}',
    "staffNotes" TEXT NOT NULL DEFAULT '',
    "isBlocked" BOOLEAN NOT NULL DEFAULT false,
    "blockedReason" TEXT NOT NULL DEFAULT '',
    "blockedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Client_tenantId_clientKey_key" ON "Client"("tenantId", "clientKey");

-- CreateIndex
CREATE INDEX "Client_tenantId_isBlocked_idx" ON "Client"("tenantId", "isBlocked");

-- AddForeignKey
ALTER TABLE "Client" ADD CONSTRAINT "Client_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
