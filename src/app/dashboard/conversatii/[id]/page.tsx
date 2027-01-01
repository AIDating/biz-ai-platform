import { notFound } from "next/navigation";
import { Suspense } from "react";
import { UnifiedInbox } from "@/components/inbox/unified-inbox";
import { getDictionary, getLocale } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { loadInbox, loadInboxThread, parseInboxFilters } from "@/lib/inbox";

export const instant = false;

type Search = { channel?: string; status?: string; q?: string };

export default function ConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <Thread params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Thread({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const user = await requireUser();
  const [{ id }, dict, locale, query] = await Promise.all([params, getDictionary(), getLocale(), searchParams]);
  const filters = parseInboxFilters(query);
  const [inbox, selected] = await Promise.all([
    loadInbox(user.tenantId, filters),
    loadInboxThread(user.tenantId, id, locale),
  ]);
  if (!selected) notFound();

  return (
    <UnifiedInbox
      dict={dict}
      locale={locale}
      timezone={selected.timezone || inbox.timezone}
      filters={filters}
      counts={inbox.counts}
      threads={inbox.threads}
      selected={selected}
      showBackLink
      showFilters={false}
    />
  );
}
