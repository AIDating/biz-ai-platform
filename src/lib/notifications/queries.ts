import { tenantDb } from "@/lib/tenant-db";

export async function loadRecentNotificationLogs(tenantId: string, take = 40) {
  return tenantDb(tenantId).notificationLog.findMany({
    orderBy: { createdAt: "desc" },
    take,
  });
}

export async function loadClientNotificationLogs(tenantId: string, clientKey: string, appointmentIds: string[], take = 12) {
  return tenantDb(tenantId).notificationLog.findMany({
    where: {
      OR: [
        ...(clientKey ? [{ clientKey }] : []),
        ...(appointmentIds.length > 0 ? [{ appointmentId: { in: appointmentIds } }] : []),
      ],
    },
    orderBy: { createdAt: "desc" },
    take,
  });
}
