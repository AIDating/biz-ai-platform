import { PLAN_MONTHLY_PENCE, hasPremiumPlan, type PlanId } from "@/lib/billing";

/** Free cancellation window after a Premium upgrade, in days. */
export const PREMIUM_TRIAL_DAYS = 7;

/** Dashboard path for the self-serve Premium upgrade flow. */
export const UPGRADE_PATH = "/dashboard/upgrade";

/** Plan id applied when a paid Premium upgrade completes. */
export const UPGRADE_TARGET_PLAN = "premium" satisfies PlanId;

/** Monthly Premium Services price, in GBP pence (£199). */
export const PREMIUM_MONTHLY_PENCE = PLAN_MONTHLY_PENCE[UPGRADE_TARGET_PLAN];

export type UpgradeSchedule = {
  startedAt: Date;
  trialEndsAt: Date;
  firstInvoiceAt: Date;
  trialDays: number;
  monthlyPence: number;
  targetPlan: PlanId;
};

/**
 * Trial end and first Premium invoice, counted from `startedAt`.
 * The free window lasts PREMIUM_TRIAL_DAYS (exactly 7 × 24 hours).
 * If the customer does not cancel, the first invoice is at the end of that window, for £199.
 */
export function computeUpgradeSchedule(startedAt: Date): UpgradeSchedule {
  const start = new Date(startedAt.getTime());
  const trialEndsAt = new Date(start.getTime() + PREMIUM_TRIAL_DAYS * 24 * 60 * 60 * 1000);
  return {
    startedAt: start,
    trialEndsAt,
    firstInvoiceAt: new Date(trialEndsAt.getTime()),
    trialDays: PREMIUM_TRIAL_DAYS,
    monthlyPence: PREMIUM_MONTHLY_PENCE,
    targetPlan: UPGRADE_TARGET_PLAN,
  };
}

/** Business Store and legacy Start may see the upgrade entry points; Premium Services may not. */
export function planShowsUpgradeButton(plan: string): boolean {
  return !hasPremiumPlan(plan);
}

/**
 * Online payment is off until a Stripe secret is configured.
 * Checks only whether STRIPE_SECRET_KEY is present and non-empty; never logs or returns the value.
 */
export function isOnlinePaymentEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}
