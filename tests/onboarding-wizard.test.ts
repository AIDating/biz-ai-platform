import { describe, expect, it } from "vitest";
import { PLAN_IDS, PLAN_MONTHLY_PENCE } from "@/lib/billing";
import {
  CHECKOUT_NOT_CONFIGURED,
  buildCheckoutPayload,
  prepareCheckoutHandoff,
} from "@/lib/onboarding/checkout";
import { defaultOnboardingData } from "@/lib/onboarding/defaults";
import {
  chooseResume,
  createCorrelationId,
  createSessionKey,
  parsePersisted,
  readStoredProgress,
  writeStoredProgress,
  type PersistedOnboarding,
} from "@/lib/onboarding/persistence";
import { createOnboardingState, onboardingReducer } from "@/lib/onboarding/reducer";
import { validateAll, validateStep } from "@/lib/onboarding/schemas";
import { ONBOARDING_STEP_IDS, type OnboardingData } from "@/lib/onboarding/types";

function ready(plan: "business" | "premium" = "business"): OnboardingData {
  const data = defaultOnboardingData();
  data.plan.planId = plan;
  data.business = {
    businessName: "Salon Iris",
    description: "Salon de înfrumusețare în Cluj.",
    phone: "0722123456",
    city: "Cluj",
    timezone: "Europe/Bucharest",
  };
  data.catalog.items = [
    {
      name: plan === "premium" ? "Tuns" : "Șampon",
      durationMin: plan === "premium" ? 45 : null,
      price: 80,
      currency: "RON",
      note: "",
    },
  ];
  data.agent.greeting = "Bună! Cu ce vă pot ajuta?";
  data.marketing = { choice: "later", platforms: [] };
  data.website = { hasWebsite: true, websiteUrl: "https://salon.example", placement: "footer" };
  data.whatsapp = { interested: false, displayName: "", language: "ro" };
  data.phone = { interested: false, forwardNumber: "", voice: "feminine" };
  data.checkout = { billingName: "Ana Pop", billingEmail: "ana@salon.example", acceptTerms: true };
  return data;
}

function persisted(partial: Partial<PersistedOnboarding> = {}): PersistedOnboarding {
  return {
    version: 1,
    sessionKey: createSessionKey(),
    correlationId: createCorrelationId(),
    stepId: "business",
    furthestId: "business",
    status: "draft",
    data: ready(),
    updatedAt: "2026-12-10T10:00:00.000Z",
    ...partial,
  };
}

describe("onboarding reducer", () => {
  it("keeps each section and blocks skipping ahead", () => {
    let state = createOnboardingState();
    state = onboardingReducer(state, { type: "patch", section: "plan", value: { planId: "premium" } });
    expect(state.data.plan.planId).toBe("premium");
    expect(state.stepId).toBe("plan");
    state = onboardingReducer(state, { type: "goto", stepId: "checkout" });
    expect(state.stepId).toBe("plan");
    state = onboardingReducer(state, { type: "next" });
    expect(state.stepId).toBe("business");
    expect(state.furthestId).toBe("business");
    state = onboardingReducer(state, { type: "back" });
    expect(state.stepId).toBe("plan");
    state = onboardingReducer(state, { type: "back" });
    expect(state.stepId).toBe("plan");
  });

  it("hydrates the saved step and clears errors", () => {
    const dirty = onboardingReducer(createOnboardingState(), { type: "setErrors", errors: { planId: "invalid_plan" } });
    const next = onboardingReducer(dirty, {
      type: "hydrate",
      stepId: "website",
      furthestId: "checkout",
      data: ready("premium"),
      status: "draft",
    });
    expect(next.stepId).toBe("website");
    expect(next.furthestId).toBe("checkout");
    expect(next.errors).toEqual({});
    expect(next.data.business.businessName).toBe("Salon Iris");
  });

  it("editing after ready returns the draft to draft status", () => {
    const readyState = onboardingReducer(createOnboardingState(), { type: "markReady" });
    const edited = onboardingReducer(readyState, {
      type: "patch",
      section: "checkout",
      value: { billingName: "Ana", billingEmail: "ana@salon.example", acceptTerms: false },
    });
    expect(edited.status).toBe("draft");
  });
});

describe("onboarding validation", () => {
  it("accepts only the two current plans", () => {
    expect(PLAN_IDS).toEqual(["business", "premium"]);
    expect(validateStep("plan", defaultOnboardingData()).ok).toBe(false);
    const legacy = defaultOnboardingData();
    legacy.plan.planId = "start" as "business";
    expect(validateStep("plan", legacy).ok).toBe(false);
    const business = defaultOnboardingData();
    business.plan.planId = "business";
    expect(validateStep("plan", business)).toEqual({ ok: true });
  });

  it("requires a duration on Premium Services and blocks closed weeks", () => {
    const premium = ready("premium");
    premium.catalog.items[0]!.durationMin = null;
    const catalog = validateStep("catalog", premium);
    expect(catalog.ok).toBe(false);
    if (!catalog.ok) expect(catalog.errors["items.0.durationMin"]).toBe("catalog_duration");

    const store = ready("business");
    store.catalog.items[0]!.durationMin = null;
    expect(validateStep("catalog", store).ok).toBe(true);

    const hours = ready();
    hours.hours.openings = hours.hours.openings.map((opening) => ({ ...opening, enabled: false }));
    const hoursResult = validateStep("hours", hours);
    expect(hoursResult.ok).toBe(false);
    if (!hoursResult.ok) expect(hoursResult.errors.openings).toBe("hours_empty");
  });

  it("stops the wizard on an invalid step and accepts a complete draft", () => {
    const data = ready("premium");
    data.website = { hasWebsite: true, websiteUrl: "not a url", placement: "footer" };
    const all = validateAll(data);
    expect(all.ok).toBe(false);
    if (!all.ok) expect(all.stepId).toBe("website");
    expect(validateAll(ready("business")).ok).toBe(true);
    expect(validateAll(ready("premium")).ok).toBe(true);
  });

  it("requires an explicit whatsapp preference and a real phone when interested", () => {
    const data = ready();
    data.whatsapp.interested = null;
    expect(validateStep("whatsapp", data).ok).toBe(false);
    data.phone.interested = true;
    data.phone.forwardNumber = "123";
    const phone = validateStep("phone", data);
    expect(phone.ok).toBe(false);
    if (!phone.ok) expect(phone.errors.forwardNumber).toBe("invalid_phone");
  });
});

describe("onboarding persistence", () => {
  it("round-trips progress and rejects corrupt payloads", () => {
    const memory = new Map<string, string>();
    const store = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => void memory.set(key, value),
      removeItem: (key: string) => void memory.delete(key),
    };
    const progress = persisted();
    writeStoredProgress(store, progress);
    expect(readStoredProgress(store)).toMatchObject({
      stepId: "business",
      sessionKey: progress.sessionKey,
      data: { plan: { planId: "business" } },
    });
    expect(parsePersisted("{")).toBeNull();
    expect(parsePersisted({ version: 2, stepId: "plan" })).toBeNull();
    expect(parsePersisted({ version: 1, stepId: "start", updatedAt: "2026-12-10T10:00:00.000Z" })).toBeNull();
  });

  it("resumes the newer copy and prefers the server when timestamps match", () => {
    const server = persisted({ updatedAt: "2026-12-10T12:00:00.000Z", stepId: "hours" });
    const local = persisted({
      sessionKey: server.sessionKey,
      correlationId: server.correlationId,
      updatedAt: "2026-12-10T12:00:01.000Z",
      stepId: "website",
    });
    expect(chooseResume(server, local)?.stepId).toBe("website");
    expect(chooseResume(server, { ...local, updatedAt: server.updatedAt })?.stepId).toBe("hours");
    expect(chooseResume(null, local)?.stepId).toBe("website");
    expect(chooseResume(server, null)?.stepId).toBe("hours");
  });
});

describe("checkout handoff", () => {
  it("builds the two plan prices and refuses to claim a payment", async () => {
    expect(ONBOARDING_STEP_IDS[0]).toBe("plan");
    expect(ONBOARDING_STEP_IDS.at(-1)).toBe("checkout");
    const business = buildCheckoutPayload({ tenantId: "ten_1", data: ready("business") });
    const premium = buildCheckoutPayload({ tenantId: "ten_1", data: ready("premium") });
    expect(business?.amountPence).toBe(PLAN_MONTHLY_PENCE.business);
    expect(premium?.amountPence).toBe(PLAN_MONTHLY_PENCE.premium);
    expect(business?.amountPence).toBe(9900);
    expect(premium?.amountPence).toBe(19900);
    expect(business?.planId).not.toBe("start");
    expect(buildCheckoutPayload({ tenantId: "ten_1", data: defaultOnboardingData() })).toBeNull();
    const handoff = await prepareCheckoutHandoff(business!);
    expect(handoff.status).toBe(CHECKOUT_NOT_CONFIGURED);
    expect(handoff.label).toBe("în curând");
    expect(JSON.stringify(handoff)).not.toMatch(/sk_live|sk_test|paid|succeeded/i);
    await expect(prepareCheckoutHandoff({ ...business!, amountPence: 4900 })).rejects.toThrow("invalid_checkout_payload");
  });
});
