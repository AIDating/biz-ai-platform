import { PLAN_MONTHLY_PENCE, type PlanId } from "@/lib/billing";
import { validateAll } from "@/lib/onboarding/schemas";
import type { OnboardingData, OnboardingSkips } from "@/lib/onboarding/types";

export const CHECKOUT_CURRENCY = "GBP" as const;
export const CHECKOUT_INTERVAL = "month" as const;
export const CHECKOUT_NOT_CONFIGURED = "not_configured" as const;

export const PLAN_CHECKOUT_NAMES: Record<PlanId, string> = {
  business: "RedLine Business Store",
  premium: "RedLine Premium Services",
};

/**
 * Payload a future Stripe Checkout Session creator can consume.
 * Amounts are monthly pence. This object does not confirm a payment.
 */
export type CheckoutPayload = {
  version: 1;
  tenantId: string;
  planId: PlanId;
  planName: string;
  amountPence: number;
  currency: typeof CHECKOUT_CURRENCY;
  interval: typeof CHECKOUT_INTERVAL;
  customer: {
    name: string;
    email: string;
  };
  lineItem: {
    name: string;
    description: string;
    amountPence: number;
    quantity: 1;
  };
  metadata: {
    businessName: string;
    websiteUrl: string;
    onboardingStatus: "ready_for_checkout";
  };
};

export type CheckoutHandoffResult = {
  status: typeof CHECKOUT_NOT_CONFIGURED;
  /** Honest label used across the product for unfinished features. */
  label: "în curând";
  payload: CheckoutPayload;
};

/** Replace `prepare` with Stripe Checkout later. Do not report a payment as paid here. */
export interface CheckoutHandoff {
  prepare(payload: CheckoutPayload): Promise<CheckoutHandoffResult>;
}

export function buildCheckoutPayload(input: {
  tenantId: string;
  data: OnboardingData;
  skips?: OnboardingSkips;
}): CheckoutPayload | null {
  if (!input.tenantId.trim()) return null;
  const valid = validateAll(input.data, input.skips);
  if (!valid.ok) return null;
  const planId = input.data.plan.planId;
  if (planId !== "business" && planId !== "premium") return null;
  const amountPence = PLAN_MONTHLY_PENCE[planId];
  const planName = PLAN_CHECKOUT_NAMES[planId];
  return {
    version: 1,
    tenantId: input.tenantId.trim(),
    planId,
    planName,
    amountPence,
    currency: CHECKOUT_CURRENCY,
    interval: CHECKOUT_INTERVAL,
    customer: {
      name: input.data.checkout.billingName.trim(),
      email: input.data.checkout.billingEmail.trim().toLowerCase(),
    },
    lineItem: {
      name: planName,
      description: `${planName} · monthly`,
      amountPence,
      quantity: 1,
    },
    metadata: {
      businessName: input.data.business.businessName.trim(),
      websiteUrl: input.data.website.hasWebsite ? input.data.website.websiteUrl.trim() : "",
      onboardingStatus: "ready_for_checkout",
    },
  };
}

export async function prepareCheckoutHandoff(payload: CheckoutPayload): Promise<CheckoutHandoffResult> {
  if (payload.currency !== "GBP" || payload.interval !== "month" || payload.version !== 1) {
    throw new Error("invalid_checkout_payload");
  }
  if (payload.planId !== "business" && payload.planId !== "premium") {
    throw new Error("invalid_checkout_payload");
  }
  if (payload.amountPence !== PLAN_MONTHLY_PENCE[payload.planId]) {
    throw new Error("invalid_checkout_payload");
  }
  return {
    status: CHECKOUT_NOT_CONFIGURED,
    label: "în curând",
    payload,
  };
}

export const pendingStripeCheckoutHandoff: CheckoutHandoff = {
  prepare: prepareCheckoutHandoff,
};
