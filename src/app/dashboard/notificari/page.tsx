import { Suspense } from "react";
import { NotificationsSettingsForm } from "@/components/notifications-settings-form";
import { Badge } from "@/components/ui/badge";
import { getDictionary, getLocale } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { loadTenantNotificationSettings } from "@/lib/notifications/config";
import { loadRecentNotificationLogs } from "@/lib/notifications/queries";
import { loadNotificationChannelStatus } from "@/lib/notifications/status";
import { tenantDb } from "@/lib/tenant-db";
import { formatWhen } from "@/lib/time";

export const instant = false;

export default function NotificationsPage() {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <NotificationsSettings />
    </Suspense>
  );
}

async function NotificationsSettings() {
  const user = await requireUser();
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const [settings, logs, channels, agent] = await Promise.all([
    loadTenantNotificationSettings(user.tenantId),
    loadRecentNotificationLogs(user.tenantId),
    loadNotificationChannelStatus(user.tenantId),
    tenantDb(user.tenantId).agentProfile.findFirst(),
  ]);
  const timezone = agent?.timezone ?? "Europe/Bucharest";
  const copy = dict.notifications;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-4xl">{copy.title}</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">{copy.subtitle}</p>
      </div>

      <section className="cc-glass rounded-2xl p-5">
        <h2 className="font-display text-2xl">{copy.statusTitle}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone={channels.whatsappConnected ? "good" : "warn"}>
            {channels.whatsappConnected ? copy.whatsappOn : copy.whatsappOff}
          </Badge>
          <Badge tone={channels.smsConnected ? "good" : "warn"}>
            {channels.smsConnected ? copy.smsOn : copy.smsOff}
          </Badge>
          <Badge tone={channels.emailConfigured ? "good" : "warn"}>
            {channels.emailConfigured ? copy.emailOn : copy.emailOff}
          </Badge>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div className="min-w-0">
          <NotificationsSettingsForm settings={settings} dict={dict} />
        </div>
        <section className="cc-glass min-w-0 space-y-3 rounded-2xl p-5">
          <h2 className="font-display text-2xl">{copy.logTitle}</h2>
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">{copy.logEmpty}</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-white/10">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-white/10 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">{copy.colEvent}</th>
                    <th className="px-4 py-3 font-medium">{copy.colChannel}</th>
                    <th className="px-4 py-3 font-medium">{copy.colRecipient}</th>
                    <th className="px-4 py-3 font-medium">{copy.colStatus}</th>
                    <th className="px-4 py-3 font-medium">{copy.colWhen}</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} className="border-b border-white/10 last:border-b-0">
                      <td className="px-4 py-3">{eventLabel(log.event, copy)}</td>
                      <td className="px-4 py-3">{channelLabel(log.channel)}</td>
                      <td className="px-4 py-3">{log.recipient || "—"}</td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTone(log.status)}>{statusLabel(log.status, copy)}</Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatWhen(log.createdAt, timezone, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function eventLabel(
  event: string,
  copy: {
    eventCreated: string;
    eventConfirmed: string;
    eventReminder24h: string;
    eventReminder2h: string;
    eventCancelled: string;
    eventTrialEnding: string;
    eventTrialEnded: string;
  },
) {
  if (event === "created") return copy.eventCreated;
  if (event === "confirmed") return copy.eventConfirmed;
  if (event === "reminder_24h") return copy.eventReminder24h;
  if (event === "reminder_2h") return copy.eventReminder2h;
  if (event === "cancelled") return copy.eventCancelled;
  if (event === "trial_ending") return copy.eventTrialEnding;
  if (event === "trial_ended") return copy.eventTrialEnded;
  return event;
}

function statusLabel(
  status: string,
  copy: { statusSent: string; statusSkipped: string; statusFailed: string; statusOptedOut: string; statusPending: string },
) {
  if (status === "sent") return copy.statusSent;
  if (status === "failed") return copy.statusFailed;
  if (status === "opted_out") return copy.statusOptedOut;
  if (status === "pending") return copy.statusPending;
  return copy.statusSkipped;
}

function channelLabel(channel: string) {
  if (channel === "whatsapp") return "WhatsApp";
  if (channel === "sms") return "SMS";
  if (channel === "email") return "Email";
  return "—";
}

function statusTone(status: string): "good" | "warn" | "bad" | "neutral" {
  if (status === "sent") return "good";
  if (status === "failed") return "bad";
  if (status === "opted_out") return "warn";
  return "neutral";
}
