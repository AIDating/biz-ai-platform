import { Suspense } from "react";
import { UnifiedInbox } from "@/components/inbox/unified-inbox";
import { getDictionary, getLocale } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { loadInbox, loadInboxThread, parseInboxFilters } from "@/lib/inbox";

export const instant = false;

type Search = { channel?: string; status?: string; q?: string; thread?: string };

export default function ConversationsPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <Conversations searchParams={searchParams} />
    </Suspense>
  );
}

async function Conversations({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireUser();
  const [dict, locale, params] = await Promise.all([getDictionary(), getLocale(), searchParams]);
  const filters = parseInboxFilters(params);
  const inbox = await loadInbox(user.tenantId, filters);
  const selectedId = params.thread || inbox.threads[0]?.id || "";
  const selected = selectedId ? await loadInboxThread(user.tenantId, selectedId, locale) : null;

  return (
    <UnifiedInbox
      dict={dict}
      locale={locale}
      timezone={inbox.timezone}
      filters={filters}
      counts={inbox.counts}
      threads={inbox.threads}
      selected={selected}
    />
  );
}
