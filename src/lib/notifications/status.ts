import { readChannelSecrets } from "@/lib/channels/store";
import { loadSmsSendConfig } from "@/lib/notifications/providers/sms";

export async function loadNotificationChannelStatus(tenantId: string) {
  const [whatsapp, sms] = await Promise.all([
    readChannelSecrets(tenantId, "whatsapp"),
    loadSmsSendConfig(tenantId),
  ]);
  return {
    whatsappConnected: Boolean(whatsapp.enabled && whatsapp.fields.phoneNumberId && whatsapp.secrets.accessToken),
    smsConnected: sms.ready,
  };
}
