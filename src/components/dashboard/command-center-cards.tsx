import Link from "next/link";
import { setLeadStatusAction } from "@/app/dashboard/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/i18n/ro";

export function CommandCenterKpi({
  label,
  value,
  hint,
}: {
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <article className="dashboard-glass rounded-2xl px-5 py-4">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="mt-2 font-display text-4xl">{value}</p>
      {hint ? <p className="mt-2 text-xs text-muted-foreground">{hint}</p> : null}
    </article>
  );
}

export function CommandCenterEmpty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-white/15 px-4 py-8 text-center">
      <p className="font-medium">{title}</p>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

export function CommandCenterLeads({
  dict,
  leads,
  premium,
}: {
  dict: Dictionary;
  premium: boolean;
  leads: { id: string; name: string; phone: string; email: string }[];
}) {
  return (
    <section className="dashboard-glass rounded-2xl p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-display text-2xl">{dict.dash.recentLeads}</h2>
        {premium ? (
          <Button asChild variant="ghost" size="sm">
            <Link href="/dashboard/clienti">{dict.dash.seeCustomers}</Link>
          </Button>
        ) : null}
      </div>
      {leads.length === 0 ? (
        <CommandCenterEmpty title={dict.dash.emptyLeadsTitle} body={dict.dash.emptyLeads} />
      ) : (
        <ul className="space-y-3">
          {leads.map((lead) => (
            <li key={lead.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
              <div className="min-w-0">
                <p className="truncate font-medium">{lead.name}</p>
                <p className="truncate text-sm text-muted-foreground">{lead.phone || lead.email}</p>
              </div>
              <form action={setLeadStatusAction}>
                <input type="hidden" name="id" value={lead.id} />
                <input type="hidden" name="status" value="handled" />
                <Button type="submit" size="sm" variant="secondary">
                  {dict.dash.markHandled}
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CommandCenterAppointments({
  dict,
  premium,
  appointments,
}: {
  dict: Dictionary;
  premium: boolean;
  appointments: { id: string; clientName: string; service: string; when: string }[];
}) {
  return (
    <section className="dashboard-glass rounded-2xl p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-display text-2xl">{dict.dash.todayTitle}</h2>
        {premium ? (
          <Button asChild variant="ghost" size="sm">
            <Link href="/dashboard/programari">{dict.dash.seeCalendar}</Link>
          </Button>
        ) : (
          <Badge tone="warn">{dict.nav.premium}</Badge>
        )}
      </div>
      {!premium ? (
        <CommandCenterEmpty title={dict.dash.premiumLockedTitle} body={dict.dash.premiumLockedBody} />
      ) : appointments.length === 0 ? (
        <CommandCenterEmpty title={dict.dash.emptyTodayTitle} body={dict.dash.emptyToday} />
      ) : (
        <ul className="space-y-3">
          {appointments.map((appointment) => (
            <li key={appointment.id} className="flex items-center justify-between gap-2 border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
              <div className="min-w-0">
                <p className="truncate font-medium">{appointment.clientName}</p>
                <p className="truncate text-sm text-muted-foreground">{appointment.service}</p>
              </div>
              <Badge>{appointment.when}</Badge>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CommandCenterChannels({
  dict,
  premium,
  channels,
}: {
  dict: Dictionary;
  premium: boolean;
  channels: {
    whatsappConnected: boolean;
    phoneConnected: boolean;
    marketingConnected: number;
    marketingTotal: number;
    klingConnected: boolean;
    widgetConversations: number;
  };
}) {
  const cards = [
    {
      href: "/dashboard/marketing",
      label: dict.nav.advertising,
      connected: channels.marketingConnected > 0,
      detail:
        channels.marketingConnected > 0
          ? dict.dash.connectedCount.replaceAll("{count}", String(channels.marketingConnected)).replaceAll("{total}", String(channels.marketingTotal))
          : dict.dash.notConnected,
      locked: false,
    },
    {
      href: "/dashboard/ai-studio",
      label: dict.nav.aiStudio,
      connected: channels.klingConnected,
      detail: channels.klingConnected ? dict.dash.connected : dict.dash.klingDisconnected,
      locked: false,
    },
    {
      href: "/dashboard/whatsapp",
      label: dict.nav.whatsapp,
      connected: channels.whatsappConnected,
      detail: channels.whatsappConnected ? dict.dash.connected : dict.dash.notConnected,
      locked: !premium,
    },
    {
      href: "/dashboard/phone-ai",
      label: dict.nav.aiPhoneCalls,
      connected: channels.phoneConnected,
      detail: channels.phoneConnected ? dict.dash.connected : dict.dash.notConnected,
      locked: !premium,
    },
    {
      href: "/dashboard/widget",
      label: dict.nav.websiteWidget,
      connected: premium && channels.widgetConversations > 0,
      detail: !premium
        ? dict.dash.premiumLockedBody
        : channels.widgetConversations > 0
          ? dict.dash.widgetReady
          : dict.dash.widgetDisconnected,
      locked: !premium,
    },
  ];

  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl">{dict.dash.channelsTitle}</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <Link key={card.href} href={card.href} className="dashboard-glass block rounded-2xl p-4 hover:border-[#e10600]/40">
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium">{card.label}</p>
              {card.locked ? <Badge tone="warn">{dict.nav.premium}</Badge> : null}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{card.locked ? dict.dash.locked : card.detail}</p>
            {!card.locked && !card.connected ? (
              <p className="mt-2 text-xs text-muted-foreground">{dict.dash.connectHint}</p>
            ) : null}
          </Link>
        ))}
      </div>
    </section>
  );
}
