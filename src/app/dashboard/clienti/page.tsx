import Link from "next/link";
import { Suspense } from "react";
import { setLeadStatusAction } from "@/app/dashboard/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDictionary, getLocale } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { clientProfilePath, filterClientDirectory, loadClientDirectory } from "@/lib/clients";
import { tenantDb } from "@/lib/tenant-db";
import { formatWhen } from "@/lib/time";

export const instant = false;

type Search = { tab?: string; status?: string; q?: string; filter?: string };

export default function CustomersPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <Customers searchParams={searchParams} />
    </Suspense>
  );
}

async function Customers({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireUser();
  const [dict, locale, params] = await Promise.all([getDictionary(), getLocale(), searchParams]);
  const tab = params.tab === "leads" ? "leads" : "clients";
  const db = tenantDb(user.tenantId);
  const agent = await db.agentProfile.findFirst();
  const timezone = agent?.timezone ?? "Europe/Bucharest";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-4xl">{dict.customers.title}</h1>
        <p className="mt-2 text-muted-foreground">
          {tab === "leads" ? dict.customers.leadsSubtitle : dict.customers.subtitle}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" variant={tab === "clients" ? "default" : "outline"}>
          <Link href="/dashboard/clienti">{dict.customers.tabClients}</Link>
        </Button>
        <Button asChild size="sm" variant={tab === "leads" ? "default" : "outline"}>
          <Link href="/dashboard/clienti?tab=leads">{dict.customers.tabLeads}</Link>
        </Button>
      </div>
      {tab === "leads" ? (
        <LeadInbox statusParam={params.status} dict={dict} locale={locale} timezone={timezone} tenantId={user.tenantId} />
      ) : (
        <ClientDirectory
          query={params.q ?? ""}
          filter={params.filter ?? "all"}
          dict={dict}
          locale={locale}
          timezone={timezone}
          tenantId={user.tenantId}
        />
      )}
    </div>
  );
}

async function ClientDirectory({
  query,
  filter,
  dict,
  locale,
  timezone,
  tenantId,
}: {
  query: string;
  filter: string;
  dict: Awaited<ReturnType<typeof getDictionary>>;
  locale: "ro" | "en";
  timezone: string;
  tenantId: string;
}) {
  const directory = filterClientDirectory(await loadClientDirectory(tenantId), { query, filter });
  const filters = [
    { id: "all", label: dict.customers.filterAll },
    { id: "new", label: dict.customers.filterNew },
    { id: "returning", label: dict.customers.filterReturning },
    { id: "blocked", label: dict.customers.filterBlocked },
  ];
  const filterHref = (id: string) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (id !== "all") params.set("filter", id);
    const qs = params.toString();
    return qs ? `/dashboard/clienti?${qs}` : "/dashboard/clienti";
  };

  return (
    <div className="space-y-4">
      <form className="flex flex-col gap-2 sm:flex-row" action="/dashboard/clienti">
        {filter !== "all" ? <input type="hidden" name="filter" value={filter} /> : null}
        <Input name="q" defaultValue={query} placeholder={dict.customers.search} />
        <Button type="submit" variant="outline">
          {dict.customers.searchAction}
        </Button>
      </form>
      <div className="flex flex-wrap gap-2">
        {filters.map((item) => (
          <Button key={item.id} asChild size="sm" variant={filter === item.id ? "default" : "outline"}>
            <Link href={filterHref(item.id)}>{item.label}</Link>
          </Button>
        ))}
      </div>
      {directory.length === 0 ? <p className="text-sm text-muted-foreground">{dict.customers.empty}</p> : null}
      <div className="overflow-hidden rounded-3xl border bg-card">
        {directory.map((client) => (
          <Link
            key={client.clientKey}
            href={clientProfilePath(client.clientKey)}
            className="grid gap-3 border-b px-4 py-4 last:border-b-0 hover:bg-white/[0.03] sm:grid-cols-[1.5fr_1fr_auto] sm:items-center"
          >
            <div>
              <p className="font-medium">{client.name}</p>
              <p className="text-sm text-muted-foreground">
                {[client.phone, client.email].filter(Boolean).join(" · ") || "—"}
              </p>
            </div>
            <div className="space-y-1 text-sm text-muted-foreground">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={client.kind === "returning" ? "good" : "warn"}>
                  {client.kind === "returning" ? dict.customers.badgeReturning : dict.customers.badgeNew}
                </Badge>
                {client.isBlocked ? <Badge tone="bad">{dict.customers.badgeBlocked}</Badge> : null}
              </div>
              <p>
                {dict.customers.appointments}: {client.appointmentCount}
              </p>
              <p>
                {dict.customers.lastVisit}:{" "}
                {client.lastVisitAt ? formatWhen(new Date(client.lastVisitAt), timezone, locale) : dict.customers.noVisit}
              </p>
            </div>
            <span className="text-sm underline">{dict.customers.openCard}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

async function LeadInbox({
  statusParam,
  dict,
  locale,
  timezone,
  tenantId,
}: {
  statusParam?: string;
  dict: Awaited<ReturnType<typeof getDictionary>>;
  locale: "ro" | "en";
  timezone: string;
  tenantId: string;
}) {
  const status = statusParam === "handled" || statusParam === "new" ? statusParam : "all";
  const db = tenantDb(tenantId);
  const leads = await db.lead.findMany({
    where: status === "all" ? {} : { status },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const filters = [
    { id: "all", label: dict.customers.all },
    { id: "new", label: dict.customers.fresh },
    { id: "handled", label: dict.customers.handled },
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {filters.map((filter) => (
          <Button key={filter.id} asChild size="sm" variant={status === filter.id ? "default" : "outline"}>
            <Link
              href={
                filter.id === "all" ? "/dashboard/clienti?tab=leads" : `/dashboard/clienti?tab=leads&status=${filter.id}`
              }
            >
              {filter.label}
            </Link>
          </Button>
        ))}
      </div>
      {leads.length === 0 ? <p className="text-sm text-muted-foreground">{dict.customers.leadsEmpty}</p> : null}
      <div className="overflow-hidden rounded-3xl border bg-card">
        {leads.map((lead) => (
          <article
            key={lead.id}
            className="grid gap-3 border-b px-4 py-4 last:border-b-0 sm:grid-cols-[1.4fr_1fr_auto] sm:items-center"
          >
            <div>
              <p className="font-medium">{lead.name}</p>
              <p className="text-sm text-muted-foreground">{[lead.phone, lead.email].filter(Boolean).join(" · ") || "—"}</p>
              {lead.note ? <p className="mt-1 text-sm">{lead.note}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Badge tone={lead.status === "new" ? "warn" : "good"}>
                {lead.status === "handled" ? dict.status.handled : dict.status.new}
              </Badge>
              <span>{dict.status[lead.source as "web_widget"] ?? lead.source}</span>
              <span>{formatWhen(lead.createdAt, timezone, locale)}</span>
            </div>
            <form action={setLeadStatusAction}>
              <input type="hidden" name="id" value={lead.id} />
              <input type="hidden" name="status" value={lead.status === "handled" ? "new" : "handled"} />
              <Button type="submit" size="sm" variant="secondary">
                {lead.status === "handled" ? dict.customers.reopen : dict.customers.markHandled}
              </Button>
            </form>
          </article>
        ))}
      </div>
    </div>
  );
}
