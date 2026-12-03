import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDictionary } from "@/i18n";
import { isPlatformAdmin } from "@/lib/admin-access";
import { requireUser } from "@/lib/auth";
import { formatGbp, PLAN_MONTHLY_PENCE } from "@/lib/billing";
import { getTenantPlan } from "@/lib/plan-access";
import {
  PREMIUM_MONTHLY_PENCE,
  PREMIUM_TRIAL_DAYS,
  planShowsUpgradeButton,
} from "@/lib/upgrade-offer";

export const instant = false;

function fill(template: string, values: Record<string, string>) {
  return Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, value), template);
}

export default async function UpgradePage() {
  const user = await requireUser();
  if (!user.tenantId) {
    if (isPlatformAdmin(user)) redirect("/admin");
    redirect("/login");
  }

  const [dict, plan] = await Promise.all([getDictionary(), getTenantPlan(user.tenantId)]);
  const copy = dict.upgrade;
  const price = formatGbp(PREMIUM_MONTHLY_PENCE);
  const days = String(PREMIUM_TRIAL_DAYS);

  if (!planShowsUpgradeButton(plan)) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="font-display text-4xl">{copy.alreadyTitle}</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">{copy.alreadyBody}</p>
        <Button asChild variant="outline">
          <Link href="/dashboard">{copy.back}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <header className="max-w-3xl space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E10600]">{copy.kicker}</p>
        <h1 className="font-display text-4xl">{copy.title}</h1>
        <p className="text-sm text-muted-foreground">{copy.subtitle}</p>
      </header>

      <section className="grid gap-4 md:grid-cols-2" aria-label={copy.compareLabel}>
        <Card>
          <CardHeader>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {copy.currentLabel}
            </p>
            <CardTitle>{dict.admin.planBusiness}</CardTitle>
            <p className="text-3xl font-semibold tracking-tight">
              {formatGbp(PLAN_MONTHLY_PENCE.business)}
              <span className="text-base font-normal text-muted-foreground">{copy.period}</span>
            </p>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{copy.currentBlurb}</p>
            <ul className="mt-4 space-y-2">
              {copy.currentFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E10600]" aria-hidden />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="border-[#e10600]/30">
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E10600]">
                {copy.targetLabel}
              </p>
              <Badge tone="warn">{dict.planGate.badge}</Badge>
            </div>
            <CardTitle>{dict.admin.planPremium}</CardTitle>
            <p className="text-3xl font-semibold tracking-tight">
              {price}
              <span className="text-base font-normal text-muted-foreground">{copy.period}</span>
            </p>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{copy.targetBlurb}</p>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {copy.addedLabel}
            </p>
            <ul className="mt-2 space-y-2">
              {copy.addedFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E10600]" aria-hidden />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl">{copy.termsTitle}</h2>
        <ul className="space-y-3 text-sm leading-relaxed">
          <li className="border-l-2 border-[#e10600] pl-4">{fill(copy.termsTrial, { days })}</li>
          <li className="border-l-2 border-[#e10600] pl-4">{fill(copy.termsInvoice, { days, price })}</li>
          <li className="border-l-2 border-[#e10600] pl-4">{fill(copy.termsCancel, { days })}</li>
        </ul>
      </section>

      <Card className="border-[#e10600]/20 bg-[#fafafa]">
        <CardContent className="flex flex-col gap-4 py-8 sm:flex-row sm:items-start">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#e10600]/30 bg-white text-[#e10600]"
            aria-hidden
          >
            <Lock className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-2xl">{copy.checkoutTitle}</h2>
              <Badge tone="warn">{copy.comingSoonBadge}</Badge>
            </div>
            <p className="max-w-2xl text-sm text-muted-foreground">{copy.comingSoonBody}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="brass" disabled aria-disabled="true">
                {copy.confirmCta}
              </Button>
              <Button asChild variant="outline">
                <Link href="/dashboard">{copy.back}</Link>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">{copy.noChargeNote}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
