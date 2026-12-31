import { NOTIFICATION_CLAIM_CHANNEL } from "@/lib/notifications/config";
import { tenantDb } from "@/lib/tenant-db";

const VISIBLE_LOG_WHERE = { channel: { not: NOTIFICATION_CLAIM_CHANNEL } };

export async function loadRecentNotificationLogs(tenantId: string, take = 40) {
  return tenantDb(tenantId).notificationLog.findMany({
    where: VISIBLE_LOG_WHERE,
    orderBy: { createdAt: "desc" },
    take,
  });
}

export async function loadClientNotificationLogs(
  tenantId: string,
  clientKeys: string | string[],
  appointmentIds: string[],
  take = 12,
) {
  const keys = (Array.isArray(clientKeys) ? clientKeys : [clientKeys]).filter(Boolean);
  return tenantDb(tenantId).notificationLog.findMany({
    where: {
      ...VISIBLE_LOG_WHERE,
      OR: [
        ...(keys.length > 0 ? [{ clientKey: { in: keys } }] : []),
        ...(appointmentIds.length > 0 ? [{ appointmentId: { in: appointmentIds } }] : []),
      ],
    },
    orderBy: { createdAt: "desc" },
    take,
  });
}
