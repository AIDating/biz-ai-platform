import { readChannelSecrets } from "@/lib/channels/store";
import { emailNotificationsConfigured } from "@/lib/notifications/providers/email";
import { loadSmsSendConfig } from "@/lib/notifications/providers/sms";

export async function loadNotificationChannelStatus(tenantId: string) {
  const [whatsapp, sms] = await Promise.all([
    readChannelSecrets(tenantId, "whatsapp"),
    loadSmsSendConfig(tenantId),
  ]);
  return {
    whatsappConnected: Boolean(whatsapp.enabled && whatsapp.fields.phoneNumberId && whatsapp.secrets.accessToken),
    smsConnected: sms.ready,
    emailConfigured: emailNotificationsConfigured(),
  };
}
