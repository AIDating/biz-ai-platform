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
                "border p-4 text-left",
                selected ? "border-[#e10600] bg-[#fff8f7]" : "border-[#dedede] bg-white",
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
