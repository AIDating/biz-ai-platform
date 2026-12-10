import type { PlanId } from "@/lib/billing";
import type { ToneKey } from "@/lib/services";
import { SLOT_LENGTHS, TIMEZONES, TONE_KEYS } from "@/lib/services";
import type { CatalogDraftItem, OnboardingData, OpeningDraft } from "@/lib/onboarding/types";

export function defaultOpenings(): OpeningDraft[] {
  return [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    enabled: dayOfWeek >= 1 && dayOfWeek <= 5,
    startMin: 9 * 60,
    endMin: 17 * 60,
  }));
}

export function emptyCatalogItem(): CatalogDraftItem {
  return { name: "", durationMin: null, price: null, currency: "RON", note: "" };
}

export function defaultOnboardingData(): OnboardingData {
  return {
    plan: { planId: "" },
    business: {
      businessName: "",
      description: "",
      phone: "",
      city: "",
      timezone: "Europe/Bucharest",
    },
    catalog: { items: [emptyCatalogItem()] },
    agent: {
      greeting: "",
      tone: "prietenos",
      customInstructions: "",
      slotMinutes: 30,
      enabled: true,
    },
    hours: { openings: defaultOpenings() },
    marketing: { choice: "", platforms: [] },
    website: { hasWebsite: null, websiteUrl: "", placement: "footer" },
    whatsapp: { interested: null, displayName: "", language: "ro" },
    phone: { interested: null, forwardNumber: "", voice: "feminine" },
    checkout: { billingName: "", billingEmail: "", acceptTerms: false },
  };
}

export type OnboardingSeedInput = {
  planId: PlanId;
  businessName: string;
  description: string;
  greeting: string;
  tone: string;
  customInstructions: string;
  slotMinutes: number;
  timezone: string;
  enabled: boolean;
  ownerName: string;
  email: string;
  items: CatalogDraftItem[];
  openings: OpeningDraft[];
};

/** Prefill from the account created at sign-up. The visitor still confirms every step. */
export function seedOnboardingData(input: OnboardingSeedInput): OnboardingData {
  const base = defaultOnboardingData();
  const tone = (TONE_KEYS as readonly string[]).includes(input.tone) ? (input.tone as ToneKey) : base.agent.tone;
  const timezone = (TIMEZONES as readonly string[]).includes(input.timezone) ? input.timezone : base.business.timezone;
  const slotMinutes = (SLOT_LENGTHS as readonly number[]).includes(input.slotMinutes)
    ? input.slotMinutes
    : base.agent.slotMinutes;
  return {
    ...base,
    plan: { planId: input.planId },
    business: {
      ...base.business,
      businessName: input.businessName,
      description: input.description,
      timezone,
    },
    catalog: { items: input.items.length > 0 ? input.items.slice(0, 30) : base.catalog.items },
    agent: {
      greeting: input.greeting,
      tone,
      customInstructions: input.customInstructions,
      slotMinutes,
      enabled: input.enabled,
    },
    hours: { openings: input.openings.length === 7 ? input.openings : base.hours.openings },
    checkout: {
      billingName: input.ownerName,
      billingEmail: input.email,
      acceptTerms: false,
    },
  };
}
