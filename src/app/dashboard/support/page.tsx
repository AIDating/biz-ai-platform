import Link from "next/link";
import { Suspense } from "react";
import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getDictionary } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { normalizePlan } from "@/lib/billing";
import { loadSupportHub } from "@/lib/support-hub";

export const instant = false;

export default function SupportPage() {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <SupportHub />
    </Suspense>
  );
}

async function SupportHub() {
  const user = await requireUser();
  const dict = await getDictionary();
  const data = await loadSupportHub(user.tenantId);
  const copy = dict.supportHub;
  const planName =
    normalizePlan(data.plan) === "premium" ? dict.admin.planPremium : dict.admin.planBusiness;
  const statusLabel =
    data.status === "active"
      ? dict.dash.statusActive
      : data.status === "suspended"
        ? dict.dash.statusSuspended
        : dict.dash.statusTrial;

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-[#e10600] uppercase">{copy.kicker}</p>
        <h1 className="mt-2 font-display text-4xl">{copy.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{copy.subtitle}</p>
      </div>

      <section className="cc-glass rounded-2xl border-t-2 border-t-[#E10600] p-5">
        <h2 className="font-display text-2xl">{copy.accountTitle}</h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <Fact label={copy.businessName} value={data.tenantName || user.tenantName} />
          <Fact label={dict.dash.planLabel} value={planName} />
          <Fact label={copy.status} value={statusLabel} />
          <Fact label={copy.agent} value={data.agentEnabled ? dict.dash.agentToggleOn : dict.dash.agentToggleOff} />
          <Fact label={copy.owner} value={user.name} />
          <Fact label={copy.ownerEmail} value={user.email} />
        </dl>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl">{copy.guidesTitle}</h2>
        <p className="max-w-2xl text-sm text-muted-foreground">{copy.guidesSubtitle}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {data.guides.map((guide) => {
            const locked = guide.premiumOnly && !data.premium;
            const item = copy.guides[guide.key];
            return (
              <Link
                key={guide.href}
                href={guide.href}
                className="cc-glass block min-w-0 rounded-2xl p-5 hover:bg-white/5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="font-display text-xl leading-tight">{item.title}</h3>
                  {locked ? (
                    <span className="flex items-center gap-2">
                      <Lock className="h-3.5 w-3.5 text-[#e10600]" aria-label={dict.nav.locked} />
                      <Badge tone="warn">{dict.nav.premium}</Badge>
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{item.body}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="cc-glass rounded-2xl p-5">
        <h2 className="font-display text-2xl">{copy.contactTitle}</h2>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">{copy.contactBody}</p>
      </section>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold tracking-[0.14em] text-[#9aa8c2] uppercase">{label}</dt>
      <dd className="mt-1 break-words text-sm text-white">{value}</dd>
    </div>
  );
}
