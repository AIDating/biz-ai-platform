"use client";

import { PLAN_MONTHLY_PENCE, formatGbp } from "@/lib/billing";
import { PLAN_CHECKOUT_NAMES, type CheckoutHandoffResult } from "@/lib/onboarding/checkout";
import { ErrorLine, Field, TextControl } from "@/components/onboarding/fields";
import type { StepProps } from "@/components/onboarding/step-props";

export function CheckoutStep({
  data,
  errors,
  copy,
  onPatch,
  handoff,
}: StepProps & { handoff: CheckoutHandoffResult | null }) {
  const checkout = data.checkout;
  const planId = data.plan.planId === "premium" || data.plan.planId === "business" ? data.plan.planId : null;
  const named = data.catalog.items.filter((item) => item.name.trim()).length;
  function patch(partial: Partial<typeof checkout>) {
    onPatch("checkout", { ...checkout, ...partial });
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{copy.checkout.intro}</p>
      <dl className="grid gap-2 rounded-lg border border-white/12 bg-white/[0.03] p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">{copy.checkout.plan}</dt>
          <dd className="font-medium">{planId ? PLAN_CHECKOUT_NAMES[planId] : "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{copy.checkout.amount}</dt>
          <dd className="font-medium">{planId ? formatGbp(PLAN_MONTHLY_PENCE[planId]) : "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{copy.checkout.business}</dt>
          <dd className="font-medium">{data.business.businessName || "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{copy.checkout.catalogCount}</dt>
          <dd className="font-medium">{copy.checkout.items.replaceAll("{count}", String(named))}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{copy.checkout.website}</dt>
          <dd className="font-medium">{data.website.hasWebsite ? data.website.websiteUrl : copy.checkout.noWebsite}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{copy.checkout.whatsapp}</dt>
          <dd className="font-medium">{data.whatsapp.interested ? copy.checkout.interested : copy.checkout.declined}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{copy.checkout.phone}</dt>
          <dd className="font-medium">{data.phone.interested ? copy.checkout.interested : copy.checkout.declined}</dd>
        </div>
      </dl>
      <Field label={copy.checkout.billingName}>
        <TextControl value={checkout.billingName} maxLength={80} onChange={(event) => patch({ billingName: event.target.value })} />
        <ErrorLine code={errors.billingName} errors={copy.errors} />
      </Field>
      <Field label={copy.checkout.billingEmail}>
        <TextControl value={checkout.billingEmail} maxLength={120} onChange={(event) => patch({ billingEmail: event.target.value })} />
        <ErrorLine code={errors.billingEmail} errors={copy.errors} />
      </Field>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={checkout.acceptTerms}
          onChange={(event) => patch({ acceptTerms: event.target.checked })}
        />
        <span>{copy.checkout.terms}</span>
      </label>
      <ErrorLine code={errors.acceptTerms ?? errors._} errors={copy.errors} />
      {handoff ? (
        <div className="rounded-lg border border-[#e10600] bg-[rgba(225,6,0,0.14)] p-4">
          <p className="text-[11px] font-medium tracking-[0.16em] text-[#ff8a84] uppercase">{handoff.label}</p>
          <p className="mt-2 font-medium text-white">{copy.checkout.notConfiguredTitle}</p>
          <p className="mt-1 text-sm text-muted-foreground">{copy.checkout.notConfiguredBody}</p>
          <p className="mt-3 text-xs text-muted-foreground">{copy.checkout.payloadTitle}</p>
          <pre className="mt-2 overflow-x-auto rounded-md bg-[rgba(5,7,13,0.8)] p-3 text-xs text-[#e8edf7]">{JSON.stringify(handoff.payload, null, 2)}</pre>
        </div>
      ) : null}
    </div>
  );
}
