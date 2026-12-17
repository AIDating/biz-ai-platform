-- Inbound events from messaging/telephony providers (WhatsApp, Phone AI).
-- Additive only. Unique per (tenantId, channel, externalId) so retries never double-book.

-- CreateTable
CREATE TABLE "ChannelEvent" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'message',
    "status" TEXT NOT NULL DEFAULT 'received',
    "detail" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChannelEvent_tenantId_createdAt_idx" ON "ChannelEvent"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChannelEvent_tenantId_channel_externalId_key" ON "ChannelEvent"("tenantId", "channel", "externalId");

-- AddForeignKey
ALTER TABLE "ChannelEvent" ADD CONSTRAINT "ChannelEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
