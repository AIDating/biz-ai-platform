"use client";

import { PLAN_MONTHLY_PENCE, formatGbp } from "@/lib/billing";
import { ErrorLine } from "@/components/onboarding/fields";
import type { StepProps } from "@/components/onboarding/step-props";
import { cn } from "@/lib/cn";

const PLANS = [
  { id: "business" as const, nameKey: "businessName" as const, bodyKey: "businessBody" as const, price: PLAN_MONTHLY_PENCE.business },
  { id: "premium" as const, nameKey: "premiumName" as const, bodyKey: "premiumBody" as const, price: PLAN_MONTHLY_PENCE.premium },
];

export function PlanStep({ data, errors, copy, onPatch }: StepProps) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{copy.plan.hint}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {PLANS.map((plan) => {
          const selected = data.plan.planId === plan.id;
          return (
            <button
              key={plan.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onPatch("plan", { planId: plan.id })}
              className={cn(
                "rounded-xl border p-4 text-left text-white",
                selected ? "border-[#e10600] bg-[rgba(225,6,0,0.14)]" : "border-white/12 bg-white/[0.04]",
              )}
            >
              <span className="block text-sm font-medium">{copy.plan[plan.nameKey]}</span>
              <span className="mt-1 block font-display text-3xl">
                {formatGbp(plan.price)}
                <span className="text-base font-normal text-muted-foreground">{copy.plan.perMonth}</span>
              </span>
              <span className="mt-2 block text-sm text-muted-foreground">{copy.plan[plan.bodyKey]}</span>
            </button>
          );
        })}
      </div>
      <ErrorLine code={errors.planId} errors={copy.errors} />
    </div>
  );
}
