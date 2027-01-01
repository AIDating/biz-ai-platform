import type { PlanId } from "@/lib/billing";
import type { MarketingPlatform } from "@/lib/marketing-platforms";
import type { ToneKey } from "@/lib/services";
import type { ServiceCurrency } from "@/lib/fx";

/** Wizard steps, in order. The first is plan selection. The last prepares payment. */
export const ONBOARDING_STEP_IDS = [
  "plan",
  "business",
  "catalog",
  "agent",
  "hours",
  "marketing",
  "website",
  "whatsapp",
  "phone",
  "checkout",
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEP_IDS)[number];

/** Steps that only capture a preference. Nothing is connected. */
export const COMING_SOON_STEPS = ["whatsapp", "phone"] as const satisfies readonly OnboardingStepId[];

export function isOnboardingStepId(value: string): value is OnboardingStepId {
  return (ONBOARDING_STEP_IDS as readonly string[]).includes(value);
}

export function isComingSoonStep(stepId: OnboardingStepId): boolean {
  return (COMING_SOON_STEPS as readonly string[]).includes(stepId);
}

export function stepIndex(stepId: OnboardingStepId): number {
  return ONBOARDING_STEP_IDS.indexOf(stepId);
}

export function nextStepId(stepId: OnboardingStepId): OnboardingStepId | null {
  return ONBOARDING_STEP_IDS[stepIndex(stepId) + 1] ?? null;
}

export function previousStepId(stepId: OnboardingStepId): OnboardingStepId | null {
  const index = stepIndex(stepId);
  return index > 0 ? (ONBOARDING_STEP_IDS[index - 1] ?? null) : null;
}

export function laterStep(left: OnboardingStepId, right: OnboardingStepId): OnboardingStepId {
  return stepIndex(left) >= stepIndex(right) ? left : right;
}

/** File that renders the step. Logged with errors so a reader can open it directly. */
export const STEP_COMPONENT_PATHS: Record<OnboardingStepId, string> = {
  plan: "src/components/onboarding/steps/plan-step.tsx",
  business: "src/components/onboarding/steps/business-step.tsx",
  catalog: "src/components/onboarding/steps/catalog-step.tsx",
  agent: "src/components/onboarding/steps/agent-step.tsx",
  hours: "src/components/onboarding/steps/hours-step.tsx",
  marketing: "src/components/onboarding/steps/marketing-step.tsx",
  website: "src/components/onboarding/steps/website-step.tsx",
  whatsapp: "src/components/onboarding/steps/whatsapp-step.tsx",
  phone: "src/components/onboarding/steps/phone-step.tsx",
  checkout: "src/components/onboarding/steps/checkout-step.tsx",
};

export const ONBOARDING_ACTIONS = {
  save: "onboarding.save",
  checkout: "onboarding.prepareCheckout",
  render: "onboarding.step.render",
  skip: "onboarding.skip",
  skipAll: "onboarding.skipAll",
} as const;

export type OnboardingActionName = (typeof ONBOARDING_ACTIONS)[keyof typeof ONBOARDING_ACTIONS];

export type FieldErrors = Record<string, string>;

export type CatalogDraftItem = {
  /** Stable row identity. The duration field keeps local state, so this must not be the array index. */
  id: string;
  name: string;
  durationMin: number | null;
  price: number | null;
  currency: ServiceCurrency;
  note: string;
};

export type OpeningDraft = {
  dayOfWeek: number;
  enabled: boolean;
  startMin: number;
  endMin: number;
};

export type WebsitePlacement = "footer" | "header" | "later";
export type MarketingChoice = "" | "now" | "later";
export type PhoneVoice = "feminine" | "masculine";

export type OnboardingData = {
  plan: { planId: "" | PlanId };
  business: {
    businessName: string;
    description: string;
    phone: string;
    city: string;
    timezone: string;
  };
  catalog: { items: CatalogDraftItem[] };
  agent: {
    greeting: string;
    tone: ToneKey;
    customInstructions: string;
    slotMinutes: number;
    enabled: boolean;
  };
  hours: { openings: OpeningDraft[] };
  marketing: {
    choice: MarketingChoice;
    platforms: MarketingPlatform[];
  };
  website: {
    hasWebsite: boolean | null;
    websiteUrl: string;
    placement: WebsitePlacement;
  };
  whatsapp: {
    interested: boolean | null;
    displayName: string;
    language: "ro" | "en";
  };
  phone: {
    interested: boolean | null;
    forwardNumber: string;
    voice: PhoneVoice;
  };
  checkout: {
    billingName: string;
    billingEmail: string;
    acceptTerms: boolean;
  };
};

export type OnboardingStatus = "draft" | "ready_for_checkout";

/** Steps 1–9. Payment is excluded on purpose. */
export type SkippableStepId = Exclude<OnboardingStepId, "checkout">;

/** Skip record stored with the draft JSON. Checkout is never a key. */
export type OnboardingSkips = {
  steps: Partial<Record<SkippableStepId, string>>;
  /** When skip-all was last used. Null if it has not been used. */
  skipAllAt: string | null;
};

export type OnboardingState = {
  stepId: OnboardingStepId;
  furthestId: OnboardingStepId;
  data: OnboardingData;
  errors: FieldErrors;
  status: OnboardingStatus;
  skips: OnboardingSkips;
};
