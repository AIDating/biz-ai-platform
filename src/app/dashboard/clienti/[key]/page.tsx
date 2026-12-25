import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PaymentPill, StatusPill } from "@/components/appointment-block";
import { ClientCardForms } from "@/components/client-card-forms";
import { ClientNotificationsPanel } from "@/components/client-notifications-panel";
import { Badge } from "@/components/ui/badge";
import { getDictionary, getLocale } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { normalizeAppointmentStatus, normalizePaymentStatus } from "@/lib/appointments";
import { decodeClientKeyParam, loadClientProfile } from "@/lib/clients";
import { loadClientNotificationLogs } from "@/lib/notifications/queries";
import { tenantDb } from "@/lib/tenant-db";
import { formatWhen } from "@/lib/time";

export const instant = false;

export default function ClientCardPage({ params }: { params: Promise<{ key: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <ClientCard params={params} />
    </Suspense>
  );
}

async function ClientCard({ params }: { params: Promise<{ key: string }> }) {
  const user = await requireUser();
  const [{ key }, dict, locale] = await Promise.all([params, getDictionary(), getLocale()]);
  const profile = await loadClientProfile(user.tenantId, decodeClientKeyParam(key), locale);
  if (!profile) notFound();
  const agent = await tenantDb(user.tenantId).agentProfile.findFirst();
  const timezone = agent?.timezone ?? "Europe/Bucharest";
  const notificationLogs = await loadClientNotificationLogs(
    user.tenantId,
    [profile.clientKey, ...profile.aliasKeys],
    profile.appointments.map((appointment) => appointment.id),
  );

  return (
    <div className="space-y-5">
      <Link href="/dashboard/clienti" className="text-sm underline">
        {dict.customers.back}
      </Link>
      <div className="cc-glass rounded-2xl border-t-2 border-t-[#E10600] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-[#e10600] uppercase">{dict.customers.contact}</p>
            <h1 className="mt-1 font-display text-4xl">{profile.name}</h1>
            <p className="mt-2 text-muted-foreground">
              {[profile.phone, profile.email].filter(Boolean).join(" · ") || dict.conversations.noContact}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone={profile.kind === "returning" ? "good" : "warn"}>
              {profile.kind === "returning" ? dict.customers.badgeReturning : dict.customers.badgeNew}
            </Badge>
            {profile.isBlocked ? <Badge tone="bad">{dict.customers.badgeBlocked}</Badge> : null}
          </div>
        </div>
      </div>

      <ClientCardForms
        clientKey={profile.clientKey}
        staffNotes={profile.staffNotes}
        preferences={profile.preferences}
        isBlocked={profile.isBlocked}
        blockedReason={profile.blockedReason}
        dict={dict}
      />

      <ClientNotificationsPanel
        clientKey={profile.clientKey}
        optedOut={profile.notificationsOptOut}
        dict={dict}
        logs={notificationLogs.map((log) => ({
          id: log.id,
          event: log.event,
          channel: log.channel,
          status: log.status,
          recipient: log.recipient,
          createdAtLabel: formatWhen(log.createdAt, timezone, locale),
        }))}
      />

      <section className="cc-glass space-y-3 rounded-2xl p-5">
        <h2 className="font-display text-2xl">{dict.customers.history}</h2>
        {profile.appointments.length === 0 ? (
          <p className="text-sm text-muted-foreground">{dict.customers.historyEmpty}</p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-white/10">
            {profile.appointments.map((appointment) => {
              const status = normalizeAppointmentStatus(appointment.status);
              const payment = normalizePaymentStatus(appointment.paymentStatus);
              return (
                <article
                  key={appointment.id}
                  className="grid gap-2 border-b border-white/10 px-4 py-3 last:border-b-0 sm:grid-cols-[1.4fr_1fr] sm:items-center"
                >
                  <div>
                    <p className="font-medium">{formatWhen(new Date(appointment.startsAt), timezone, locale)}</p>
                    <p className="text-sm text-muted-foreground">
                      {[appointment.service, appointment.workerName || dict.appointments.workerUnassigned]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={status} label={dict.status[status]} />
                    <PaymentPill paid={payment === "paid"} label={dict.paymentStatus[payment]} />
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="cc-glass space-y-3 rounded-2xl p-5">
        <h2 className="font-display text-2xl">{dict.customers.conversations}</h2>
        {profile.conversations.length === 0 ? (
          <p className="text-sm text-muted-foreground">{dict.customers.conversationsEmpty}</p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-white/10">
            {profile.conversations.map((conversation) => (
              <Link
                key={conversation.id}
                href={`/dashboard/conversatii/${conversation.id}`}
                className="block border-b border-white/10 px-4 py-3 last:border-b-0 hover:bg-white/[0.03]"
              >
                <p className="font-medium">
                  {dict.status[conversation.channel as "web_widget"] ?? conversation.channel} ·{" "}
                  {formatWhen(new Date(conversation.lastMessageAt), timezone, locale)}
                </p>
                {conversation.preview ? (
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{conversation.preview}</p>
                ) : null}
                <p className="mt-1 text-sm underline">{dict.customers.openConversation}</p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
