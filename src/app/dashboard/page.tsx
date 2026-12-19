import Link from "next/link";
import { Suspense } from "react";
import {
  CommandCenterAppointments,
  CommandCenterChannels,
  CommandCenterKpi,
  CommandCenterLeads,
} from "@/components/dashboard/command-center-cards";
import { Button } from "@/components/ui/button";
import { getDictionary, getLocale } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { loadCommandCenter } from "@/lib/command-center";
import { formatStaySpan } from "@/lib/stay";
import { formatWhen } from "@/lib/time";

export const instant = false;

export default function OverviewPage() {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const user = await requireUser();
  const [dict, locale, data] = await Promise.all([
    getDictionary(),
    getLocale(),
    loadCommandCenter(user.tenantId),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.2em] text-[#e10600] uppercase">{dict.dash.commandKicker}</p>
        <h1 className="mt-2 font-display text-4xl">{dict.dash.hello.replaceAll("{name}", user.name.split(" ")[0] ?? user.name)}</h1>
        <p className="mt-2 text-muted-foreground">{data.agentEnabled ? dict.dash.agentOn : dict.dash.agentOff}</p>
      </div>
      {data.onboardingIncomplete ? (
        <section className="dashboard-glass rounded-2xl border-t-2 border-t-[#E10600] p-5">
          <h2 className="font-display text-2xl">{dict.dash.continueSetup}</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{dict.dash.continueSetupBody}</p>
          <Button asChild className="mt-4" variant="brass">
            <Link href="/onboarding">{dict.dash.continueSetup}</Link>
          </Button>
        </section>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <CommandCenterKpi label={dict.dash.newLeads} value={data.kpis.newLeads} />
        <CommandCenterKpi
          label={dict.dash.todayAppointments}
          value={data.kpis.todayAppointments}
          hint={data.premium ? undefined : dict.dash.premiumLockedBody}
        />
        <CommandCenterKpi label={dict.dash.openConversations} value={data.kpis.conversations} />
        <CommandCenterKpi
          label={dict.dash.channelEvents}
          value={data.kpis.channelEvents}
          hint={data.kpis.channelEvents === 0 ? dict.dash.emptyChannelEvents : undefined}
        />
        <CommandCenterKpi label={dict.dash.pendingMarketing} value={data.kpis.pendingProposals} />
        <CommandCenterKpi
          label={dict.dash.videoJobs}
          value={data.kpis.videoJobs}
          hint={data.channels.klingConnected ? undefined : dict.dash.klingDisconnected}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <CommandCenterLeads dict={dict} premium={data.premium} leads={data.leads} />
        <CommandCenterAppointments
          dict={dict}
          premium={data.premium}
          appointments={data.appointments.map((appointment) => ({
            id: appointment.id,
            clientName: appointment.clientName,
            service: appointment.service,
            when:
              Math.round((appointment.endsAt.getTime() - appointment.startsAt.getTime()) / 60_000) >= 60
                ? formatStaySpan(appointment.startsAt, appointment.endsAt, data.timezone, locale)
                : formatWhen(appointment.startsAt, data.timezone, locale),
          }))}
        />
      </div>
      <CommandCenterChannels dict={dict} premium={data.premium} channels={data.channels} />
      <section className="dashboard-glass rounded-2xl p-5">
        <h2 className="font-display text-2xl">{dict.dash.recentActivity}</h2>
        {data.activity.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{dict.dash.emptyActivity}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {data.activity.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.title}</p>
                  <p className="truncate text-sm text-muted-foreground">{item.detail}</p>
                </div>
                <Link href={item.href} className="text-sm text-[#e10600]">
                  {formatWhen(item.at, data.timezone, locale)}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
