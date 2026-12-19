import Link from "next/link";
import { Suspense } from "react";
import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getDictionary } from "@/i18n";
import type { Dictionary } from "@/i18n/ro";
import { requireUser } from "@/lib/auth";
import {
  loadIntegrationsHub,
  type IntegrationCard,
  type IntegrationStatus,
} from "@/lib/integrations-hub";

export const instant = false;

export default function IntegrationsPage() {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <IntegrationsHub />
    </Suspense>
  );
}

async function IntegrationsHub() {
  const user = await requireUser();
  const dict = await getDictionary();
  const data = await loadIntegrationsHub(user.tenantId);
  const copy = dict.integrationsHub;

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-[#e10600] uppercase">{copy.kicker}</p>
        <h1 className="mt-2 font-display text-4xl">{copy.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{copy.subtitle}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {data.cards.map((card) => (
          <IntegrationCardView key={card.id} card={card} dict={dict} />
        ))}
      </div>
    </div>
  );
}

function IntegrationCardView({ card, dict }: { card: IntegrationCard; dict: Dictionary }) {
  const copy = dict.integrationsHub;
  const title = copy.cards[card.id];
  const detail = copy.details[card.id];
  return (
    <Link
      href={card.href}
      className="cc-glass block min-w-0 rounded-2xl border-t-2 border-t-[#E10600] p-5 hover:bg-white/5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="font-display text-2xl leading-tight">{title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          {card.locked ? (
            <>
              <Lock className="h-3.5 w-3.5 text-[#e10600]" aria-label={dict.nav.locked} />
              <Badge tone="warn">{dict.nav.premium}</Badge>
            </>
          ) : null}
          <StatusBadge status={card.status} copy={copy} />
        </div>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{detail}</p>
      {card.accountLabel ? (
        <p className="mt-2 break-all text-sm text-[#c5cddd]">{card.accountLabel}</p>
      ) : null}
      <p className="mt-4 text-sm text-[#ff8a84]">{card.locked ? copy.openLocked : copy.open}</p>
    </Link>
  );
}

function StatusBadge({
  status,
  copy,
}: {
  status: IntegrationStatus;
  copy: Dictionary["integrationsHub"];
}) {
  const label = copy.status[status];
  if (status === "connected" || status === "platform_ready" || status === "key_issued") {
    return <Badge tone="good">{label}</Badge>;
  }
  if (status === "keys_saved" || status === "demo") return <Badge tone="warn">{label}</Badge>;
  return <Badge>{label}</Badge>;
}
