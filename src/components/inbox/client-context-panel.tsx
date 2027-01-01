import Link from "next/link";
import { StatusPill } from "@/components/appointment-block";
import { BlockedClientBanner } from "@/components/blocked-client-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/i18n/ro";
import { normalizeAppointmentStatus } from "@/lib/appointments";
import type { InboxClientSummary } from "@/lib/inbox";
import { formatWhen } from "@/lib/time";

export function ClientContextPanel({
  client,
  dict,
  locale,
  timezone,
}: {
  client: InboxClientSummary;
  dict: Dictionary;
  locale: "ro" | "en";
  timezone: string;
}) {
  const notes = [client.preferences.notes, client.staffNotes].filter(Boolean).join("\n");
  return (
    <aside className="cc-glass h-full space-y-2 overflow-y-auto rounded-2xl border border-white/10 p-3">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-[#e10600] uppercase">
          {dict.conversations.clientPanel}
        </p>
        <h2 className="mt-1 font-display text-xl">{client.name || dict.conversations.visitor}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {[client.phone, client.email].filter(Boolean).join(" · ") || dict.conversations.noContact}
        </p>
      </div>
      {client.isBlocked ? (
        <div className="space-y-2">
          <Badge tone="bad">{dict.customers.badgeBlocked}</Badge>
          <BlockedClientBanner
            message={
              client.blockedReason
                ? `${dict.customers.blockedBanner} ${client.blockedReason}`
                : dict.customers.blockedBanner
            }
          />
        </div>
      ) : null}
      <div>
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {dict.conversations.preferencesNotes}
        </p>
        {client.preferences.preferredWorker || client.preferences.preferredTime ? (
          <p className="mt-1 text-sm">
            {[client.preferences.preferredWorker, client.preferences.preferredTime].filter(Boolean).join(" · ")}
          </p>
        ) : null}
        <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
          {notes || dict.conversations.noNotes}
        </p>
      </div>
      <div>
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {dict.conversations.upcomingAppointments}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {dict.conversations.appointmentCounts
            .replace("{upcoming}", String(client.upcomingCount))
            .replace("{past}", String(client.pastCount))}
        </p>
        {client.upcomingAppointments.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{dict.conversations.noUpcoming}</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {client.upcomingAppointments.map((appointment) => {
              const status = normalizeAppointmentStatus(appointment.status);
              return (
                <li key={appointment.id} className="rounded-xl border border-white/10 px-3 py-2">
                  <p className="text-sm font-medium">{formatWhen(new Date(appointment.startsAt), timezone, locale)}</p>
                  <p className="text-xs text-muted-foreground">
                    {[appointment.service, appointment.workerName].filter(Boolean).join(" · ")}
                  </p>
                  <div className="mt-1">
                    <StatusPill status={status} label={dict.status[status]} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="flex flex-col gap-2">
        {client.clientPath ? (
          <Button asChild>
            <Link href={client.clientPath}>{dict.conversations.openClientCard}</Link>
          </Button>
        ) : null}
        <Button asChild variant="outline">
          <Link href="/dashboard/programari">{dict.conversations.openAppointments}</Link>
        </Button>
      </div>
    </aside>
  );
}
