import Link from "next/link";
import { setInboxConversationStatusAction } from "@/app/dashboard/conversatii/actions";
import { ClientContextPanel } from "@/components/inbox/client-context-panel";
import { InboxWhatsAppComposer } from "@/components/inbox/inbox-composer";
import { inboxChannelLabel, inboxRoleLabel, inboxStatusBadgeLabel, inboxStatusLabel } from "@/components/inbox/inbox-copy";
import { formatInboxRelative } from "@/components/inbox/inbox-relative-time";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Dictionary } from "@/i18n/ro";
import {
  INBOX_CUSTOMER_CHANNELS,
  INBOX_STATUSES,
  type InboxCounts,
  type InboxFilters,
  type InboxThreadDetail,
  type InboxThreadSummary,
} from "@/lib/inbox";
import { formatWhen } from "@/lib/time";
import { cn } from "@/lib/cn";

export function UnifiedInbox({
  dict,
  locale,
  timezone,
  filters,
  counts,
  threads,
  selected,
  showBackLink = false,
  showFilters = true,
}: {
  dict: Dictionary;
  locale: "ro" | "en";
  timezone: string;
  filters: InboxFilters;
  counts: InboxCounts;
  threads: InboxThreadSummary[];
  selected: InboxThreadDetail | null;
  showBackLink?: boolean;
  showFilters?: boolean;
}) {
  const now = new Date();
  return (
    <div className="flex h-[calc(100dvh-15.5rem)] flex-col gap-2 overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-[#e10600] uppercase">
            {dict.conversations.kicker}
          </p>
          <h1 className="font-display text-3xl">{dict.conversations.title}</h1>
          <p className="sr-only">{dict.conversations.subtitle}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          {dict.conversations.counts
            .replace("{total}", String(counts.total))
            .replace("{open}", String(counts.open))}
        </p>
      </div>

      {showFilters ? <InboxFiltersBar dict={dict} filters={filters} /> : null}

      <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)_minmax(15rem,18rem)]">
        <section
          className={cn(
            "cc-glass min-h-0 overflow-y-auto rounded-2xl border border-white/10",
            showBackLink ? "hidden lg:block" : "",
          )}
        >
          {threads.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">{dict.conversations.empty}</p>
          ) : (
            <ul>
              {threads.map((thread) => {
                const active = selected?.id === thread.id;
                const href = `/dashboard/conversatii/${thread.id}${filterSuffix(filters)}`;
                return (
                  <li key={thread.id} className="border-b border-white/10 last:border-b-0">
                    <Link
                      href={href}
                      className={cn(
                        "block px-3 py-2 hover:bg-white/[0.04]",
                        active ? "bg-white/[0.06]" : "",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{thread.client.name || thread.visitorName || dict.conversations.visitor}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {thread.client.phone || thread.visitorPhone || thread.visitorEmail || dict.conversations.noContact}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {formatInboxRelative(thread.lastMessageAt, now, locale)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{thread.preview}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge>{inboxChannelLabel(thread.channel, dict)}</Badge>
                        <Badge tone={thread.status === "closed" ? "neutral" : thread.status === "handed_over" ? "warn" : "good"}>
                          {inboxStatusBadgeLabel(thread.status, dict)}
                        </Badge>
                        {thread.client.isBlocked ? <Badge tone="bad">{dict.customers.badgeBlocked}</Badge> : null}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="cc-glass flex min-h-0 flex-col overflow-hidden rounded-2xl border border-white/10 p-4">
          {showBackLink ? (
            <Link href={filterHref(filters)} className="mb-3 text-sm underline lg:hidden">
              {dict.conversations.back}
            </Link>
          ) : null}
          {selected ? (
            <InboxThreadPane dict={dict} locale={locale} timezone={timezone} thread={selected} />
          ) : (
            <p className="text-sm text-muted-foreground">{dict.conversations.pickThread}</p>
          )}
        </section>

        <div className={cn("min-h-0 overflow-y-auto", selected ? "" : "hidden xl:block")}>
          {selected ? (
            <ClientContextPanel
              client={selected.client}
              dict={dict}
              locale={locale}
              timezone={timezone}
            />
          ) : (
            <aside className="cc-glass hidden rounded-2xl border border-white/10 p-4 xl:block">
              <p className="text-sm text-muted-foreground">{dict.conversations.pickThread}</p>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}

function InboxFiltersBar({ dict, filters }: { dict: Dictionary; filters: InboxFilters }) {
  return (
    <div className="cc-glass space-y-2 rounded-2xl border border-white/10 p-2.5">
      <form className="flex flex-wrap gap-2" action="/dashboard/conversatii">
        {filters.channel !== "all" ? <input type="hidden" name="channel" value={filters.channel} /> : null}
        {filters.status !== "all" ? <input type="hidden" name="status" value={filters.status} /> : null}
        <Input
          name="q"
          defaultValue={filters.query}
          placeholder={dict.conversations.searchPlaceholder}
          className="max-w-md rounded-xl border-white/10 bg-black/20"
        />
        <Button type="submit" variant="outline">
          {dict.conversations.search}
        </Button>
      </form>
      <div className="flex flex-wrap gap-2">
        <FilterPill href={filterHref({ ...filters, channel: "all" })} active={filters.channel === "all"}>
          {dict.conversations.filterAll}
        </FilterPill>
        {INBOX_CUSTOMER_CHANNELS.map((channel) => (
          <FilterPill
            key={channel}
            href={filterHref({ ...filters, channel })}
            active={filters.channel === channel}
          >
            {inboxChannelLabel(channel, dict)}
          </FilterPill>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <FilterPill href={filterHref({ ...filters, status: "all" })} active={filters.status === "all"}>
          {dict.conversations.filterAll}
        </FilterPill>
        {INBOX_STATUSES.map((status) => (
          <FilterPill
            key={status}
            href={filterHref({ ...filters, status })}
            active={filters.status === status}
          >
            {inboxStatusLabel(status, dict)}
          </FilterPill>
        ))}
      </div>
    </div>
  );
}

function FilterPill({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium",
        active ? "border-[#e10600] bg-[#e10600] text-white" : "border-white/10 text-muted-foreground hover:border-white/30",
      )}
    >
      {children}
    </Link>
  );
}

function InboxThreadPane({
  dict,
  locale,
  timezone,
  thread,
}: {
  dict: Dictionary;
  locale: "ro" | "en";
  timezone: string;
  thread: InboxThreadDetail;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-2xl">{thread.client.name || thread.visitorName || dict.conversations.visitor}</h2>
            <Badge>{inboxChannelLabel(thread.channel, dict)}</Badge>
            {thread.client.isBlocked ? <Badge tone="bad">{dict.customers.badgeBlocked}</Badge> : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {[thread.client.phone || thread.visitorPhone, thread.client.email || thread.visitorEmail]
              .filter(Boolean)
              .join(" · ") || dict.conversations.noContact}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {INBOX_STATUSES.map((status) => (
            <form key={status} action={setInboxConversationStatusAction}>
              <input type="hidden" name="id" value={thread.id} />
              <input type="hidden" name="status" value={status} />
              <Button type="submit" size="sm" variant={thread.status === status ? "default" : "outline"}>
                {status === "handed_over" ? dict.conversations.statusHandedOverLong : inboxStatusBadgeLabel(status, dict)}
              </Button>
            </form>
          ))}
          {thread.client.clientPath ? (
            <Button asChild size="sm" variant="secondary">
              <Link href={thread.client.clientPath}>{dict.conversations.clientCard}</Link>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
        {thread.messages.map((message) => {
          const fromClient = message.role === "visitor";
          const fromStaff = message.role === "staff";
          return (
            <div key={message.id} className={fromClient ? "ml-auto max-w-[36rem]" : "max-w-[36rem]"}>
              <p className="mb-1 text-xs text-muted-foreground">
                {inboxRoleLabel(message.role, dict)} · {formatWhen(new Date(message.createdAt), timezone, locale)}
              </p>
              <p
                className={cn(
                  "whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm",
                  fromClient && "bg-[#e10600] text-white",
                  fromStaff && "border border-emerald-400/40 bg-emerald-500/15 text-emerald-50",
                  !fromClient && !fromStaff && "border border-white/10 bg-white/[0.04]",
                )}
              >
                {message.content}
              </p>
            </div>
          );
        })}
      </div>

      {thread.channel === "whatsapp" ? (
        <InboxWhatsAppComposer
          key={thread.id}
          conversationId={thread.id}
          dict={dict}
          within24hWindow={Boolean(thread.whatsappWindow?.within24hWindow)}
          windowExpiresLabel={
            thread.whatsappWindow?.windowExpiresAt
              ? formatWhen(new Date(thread.whatsappWindow.windowExpiresAt), timezone, locale)
              : ""
          }
          connected={thread.whatsappConnected}
        />
      ) : (
        <div className="space-y-3 border-t border-white/10 pt-4">
          <p className="text-sm text-muted-foreground">
            {thread.channel === "phone" ? dict.conversations.phoneReadOnly : dict.conversations.widgetReadOnly}
          </p>
          <div className="flex flex-wrap gap-2">
            {thread.client.clientPath ? (
              <Button asChild size="sm">
                <Link href={thread.client.clientPath}>{dict.conversations.openClientCard}</Link>
              </Button>
            ) : null}
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/programari">{dict.conversations.openAppointments}</Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function filterHref(filters: InboxFilters): string {
  return `/dashboard/conversatii?${inboxQuery(filters)}`;
}

function inboxQuery(filters: InboxFilters): string {
  const params = new URLSearchParams();
  if (filters.channel !== "all") params.set("channel", filters.channel);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.query) params.set("q", filters.query);
  return params.toString();
}

function filterSuffix(filters: InboxFilters): string {
  const query = inboxQuery(filters);
  return query ? `?${query}` : "";
}
