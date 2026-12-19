import Link from "next/link";
import { setLeadStatusAction } from "@/app/dashboard/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/i18n/ro";
import { localizeActivityDetail, localizeActivityKind, localizeActivityTitle } from "@/lib/activity-labels";
import type { CommandCenterSnapshot } from "@/lib/command-center";
import { formatStaySpan } from "@/lib/stay";
import { formatWhen } from "@/lib/time";

export function CommandCenterCards({
  copy,
  locale,
  data,
  dict,
}: {
  copy: Dictionary["dash"];
  locale: "ro" | "en";
  data: CommandCenterSnapshot;
  dict: Dictionary;
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          label={copy.kpiLeads}
          value={data.premium ? data.newLeads : null}
          locked={!data.premium}
          lockedCopy={copy.lockedPremium}
          emptyCopy={copy.emptyKpi}
          href={data.premium ? "/dashboard/clienti" : undefined}
        />
        <KpiCard
          label={copy.kpiAppointments}
          value={data.premium ? data.todayAppointments : null}
          locked={!data.premium}
          lockedCopy={copy.lockedPremium}
          emptyCopy={copy.emptyKpi}
          href={data.premium ? "/dashboard/programari" : undefined}
        />
        <KpiCard
          label={copy.kpiConversations}
          value={data.premium ? data.openConversations : null}
          locked={!data.premium}
          lockedCopy={copy.lockedPremium}
          emptyCopy={copy.emptyKpi}
          href={data.premium ? "/dashboard/conversatii" : undefined}
        />
        <KpiCard
          label={copy.kpiMarketing}
          value={data.pendingMarketing}
          emptyCopy={data.marketingConnected === 0 && data.pendingMarketing === 0 ? copy.marketingDisconnected : copy.emptyKpi}
          href="/dashboard/marketing"
        />
        <KpiCard
          label={copy.kpiStudio}
          value={data.videoJobs}
          emptyCopy={copy.emptyKpi}
          href="/dashboard/ai-studio"
        />
        <KpiCard
          label={copy.kpiChannels}
          value={data.premium ? data.channelEvents : null}
          locked={!data.premium}
          lockedCopy={copy.lockedPremium}
          emptyCopy={
            data.premium && !data.whatsappConnected && !data.phoneConnected
              ? copy.channelDisconnected
              : copy.emptyKpi
          }
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <StatusCard
          label={copy.whatsappKpi}
          connected={data.premium && data.whatsappConnected}
          locked={!data.premium}
          copy={copy}
          href="/dashboard/whatsapp"
        />
        <StatusCard
          label={copy.phoneKpi}
          connected={data.premium && data.phoneConnected}
          locked={!data.premium}
          copy={copy}
          href="/dashboard/phone-ai"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="cc-glass rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl">{copy.recentLeads}</h2>
            {data.premium ? (
              <Button asChild variant="ghost" size="sm">
                <Link href="/dashboard/clienti">{copy.seeCustomers}</Link>
              </Button>
            ) : null}
          </div>
          {!data.premium ? <p className="text-sm text-muted-foreground">{copy.lockedPremium}</p> : null}
          {data.premium && data.recentLeads.length === 0 ? (
            <p className="text-sm text-muted-foreground">{copy.emptyLeads}</p>
          ) : null}
          {data.premium ? (
            <ul className="space-y-3">
              {data.recentLeads.map((lead) => (
                <li key={lead.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                  <div>
                    <p className="font-medium">{lead.name}</p>
                    <p className="text-sm text-muted-foreground">{lead.phone || lead.email}</p>
                  </div>
                  <form action={setLeadStatusAction}>
                    <input type="hidden" name="id" value={lead.id} />
                    <input type="hidden" name="status" value="handled" />
                    <Button type="submit" size="sm" variant="secondary">
                      {copy.markHandled}
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section className="cc-glass rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl">{copy.todayTitle}</h2>
            {data.premium ? (
              <Button asChild variant="ghost" size="sm">
                <Link href="/dashboard/programari">{copy.seeCalendar}</Link>
              </Button>
            ) : null}
          </div>
          {!data.premium ? <p className="text-sm text-muted-foreground">{copy.lockedPremium}</p> : null}
          {data.premium && data.todayAgenda.length === 0 ? (
            <p className="text-sm text-muted-foreground">{copy.emptyToday}</p>
          ) : null}
          {data.premium ? (
            <ul className="space-y-3">
              {data.todayAgenda.map((appointment) => (
                <li key={appointment.id} className="flex items-center justify-between gap-2 border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                  <div>
                    <p className="font-medium">{appointment.clientName}</p>
                    <p className="text-sm text-muted-foreground">{appointment.service}</p>
                  </div>
                  <Badge>
                    {Math.round((appointment.endsAt.getTime() - appointment.startsAt.getTime()) / 60_000) >= 60
                      ? formatStaySpan(appointment.startsAt, appointment.endsAt, data.timezone, locale)
                      : formatWhen(appointment.startsAt, data.timezone, locale)}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>

      <section className="cc-glass rounded-2xl p-5">
        <h2 className="font-display text-2xl">{copy.activityTitle}</h2>
        {data.recentActivity.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{copy.emptyActivity}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {data.recentActivity.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                <div>
                  <p className="font-medium">{localizeActivityTitle(item, dict)}</p>
                  <p className="text-sm text-muted-foreground">{localizeActivityDetail(item, dict)}</p>
                </div>
                {item.href ? (
                  <Button asChild variant="ghost" size="sm">
                    <Link href={item.href}>{copy.openItem}</Link>
                  </Button>
                ) : (
                  <Badge>{localizeActivityKind(item.kind, dict)}</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function KpiCard({
  label,
  value,
  locked = false,
  lockedCopy,
  emptyCopy,
  href,
}: {
  label: string;
  value: number | null;
  locked?: boolean;
  lockedCopy?: string;
  emptyCopy: string;
  href?: string;
}) {
  const body = (
    <div className="cc-glass rounded-2xl px-5 py-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      {locked ? (
        <p className="mt-2 text-sm text-muted-foreground">{lockedCopy}</p>
      ) : (
        <>
          <p className="font-display text-4xl">{value ?? 0}</p>
          {value === 0 ? <p className="mt-1 text-xs text-muted-foreground">{emptyCopy}</p> : null}
        </>
      )}
    </div>
  );
  return href && !locked ? <Link href={href}>{body}</Link> : body;
}

function StatusCard({
  label,
  connected,
  locked,
  copy,
  href,
}: {
  label: string;
  connected: boolean;
  locked: boolean;
  copy: Dictionary["dash"];
  href: string;
}) {
  return (
    <Link href={href} className="cc-glass flex items-center justify-between rounded-2xl px-5 py-4">
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 font-medium">
          {locked ? copy.lockedPremium : connected ? copy.connected : copy.notConnected}
        </p>
      </div>
      <Badge tone={connected ? "good" : "warn"}>{locked ? "Premium" : connected ? copy.connected : copy.notConnected}</Badge>
    </Link>
  );
}
