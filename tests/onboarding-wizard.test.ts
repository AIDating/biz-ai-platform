import { describe, expect, it } from "vitest";
import { PLAN_IDS, PLAN_MONTHLY_PENCE } from "@/lib/billing";
import {
  CHECKOUT_NOT_CONFIGURED,
  buildCheckoutPayload,
  prepareCheckoutHandoff,
} from "@/lib/onboarding/checkout";
import { catalogItemId, defaultOnboardingData, emptyCatalogItem } from "@/lib/onboarding/defaults";
import {
  ONBOARDING_STORAGE_KEY,
  chooseResume,
  createCorrelationId,
  createSessionKey,
  decideDraftWrite,
  normalizeOnboardingData,
  parsePersisted,
  readStoredProgress,
  storageKeyForTenant,
  writeStoredProgress,
  type PersistedOnboarding,
} from "@/lib/onboarding/persistence";
import {
  OnboardingSetupError,
  applyOnboardingSetupWith,
  checkoutResultFromSetup,
  isSellablePlan,
  tenantFieldsFromOnboarding,
  type OnboardingSetupTx,
} from "@/lib/onboarding/setup-write";
import { ro } from "@/i18n/ro";
import { createOnboardingState, onboardingReducer } from "@/lib/onboarding/reducer";
import { validateAll, validateStep } from "@/lib/onboarding/schemas";
import {
  emptyOnboardingSkips,
  isSkippableStep,
  normalizeOnboardingSkips,
  onboardingBlocksApp,
  wizardFinished,
} from "@/lib/onboarding/skips";
import { ONBOARDING_STEP_IDS, type OnboardingData, type OnboardingSkips, type SkippableStepId } from "@/lib/onboarding/types";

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
      id: "item-1",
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
    tenantId: "ten_salon",
    revision: 1,
    sessionKey: createSessionKey(),
    correlationId: createCorrelationId(),
    stepId: "business",
    furthestId: "business",
    status: "draft",
    data: ready(),
    skips: emptyOnboardingSkips(),
    updatedAt: "2026-12-10T10:00:00.000Z",
    ...partial,
  };
}

const at = "2026-12-10T18:00:00.000Z";

function skipped(ids: SkippableStepId[], skipAllAt: string | null = null): OnboardingSkips {
  const steps: OnboardingSkips["steps"] = {};
  for (const id of ids) steps[id] = at;
  return { steps, skipAllAt };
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

  it("skips one step without skipping payment", () => {
    const skippedPlan = onboardingReducer(createOnboardingState(), { type: "skip", at });
    expect(skippedPlan.stepId).toBe("business");
    expect(skippedPlan.furthestId).toBe("business");
    expect(skippedPlan.status).toBe("draft");
    expect(skippedPlan.skips.steps.plan).toBe(at);
    expect(skippedPlan.skips.skipAllAt).toBeNull();
    expect(wizardFinished(skippedPlan.status)).toBe(false);

    const checkout = createOnboardingState({ stepId: "checkout", furthestId: "checkout" });
    expect(onboardingReducer(checkout, { type: "skip", at })).toBe(checkout);
    expect(onboardingReducer(checkout, { type: "skipAll", at })).toBe(checkout);
    expect(isSkippableStep("checkout")).toBe(false);
    expect(isSkippableStep("phone")).toBe(true);
  });

  it("skip-all marks the remaining steps, stops on checkout, and stays resumable", () => {
    const started = onboardingReducer(createOnboardingState(), { type: "next" });
    const all = onboardingReducer(started, { type: "skipAll", at });
    expect(started.stepId).toBe("business");
    expect(all.stepId).toBe("checkout");
    expect(all.furthestId).toBe("checkout");
    expect(all.status).toBe("draft");
    expect(all.skips.skipAllAt).toBe(at);
    expect(all.skips.steps.plan).toBeUndefined();
    expect(all.skips.steps.business).toBe(at);
    expect(all.skips.steps.phone).toBe(at);
    expect(all.skips.steps).not.toHaveProperty("checkout");
    expect(onboardingBlocksApp()).toBe(false);
    expect(wizardFinished(all.status)).toBe(false);

    const revisited = onboardingReducer(all, { type: "goto", stepId: "catalog" });
    expect(revisited.stepId).toBe("catalog");
    expect(revisited.skips.steps.catalog).toBe(at);
    const filled = onboardingReducer(revisited, {
      type: "patch",
      section: "catalog",
      value: ready().catalog,
    });
    expect(filled.skips.steps.catalog).toBeUndefined();
    expect(filled.status).toBe("draft");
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

    const short = ready("premium");
    short.catalog.items[0]!.durationMin = 9;
    const shortResult = validateStep("catalog", short);
    expect(shortResult.ok).toBe(false);
    if (!shortResult.ok) expect(shortResult.errors["items.0.durationMin"]).toBe("catalog_duration_range");
    short.catalog.items[0]!.durationMin = 10;
    expect(validateStep("catalog", short).ok).toBe(true);
    short.catalog.items[0]!.durationMin = 7 * 24 * 60;
    expect(validateStep("catalog", short).ok).toBe(true);
    short.catalog.items[0]!.durationMin = 7 * 24 * 60 + 1;
    const longResult = validateStep("catalog", short);
    expect(longResult.ok).toBe(false);
    if (!longResult.ok) expect(longResult.errors["items.0.durationMin"]).toBe("catalog_duration_range");

    const hours = ready();
    hours.hours.openings = hours.hours.openings.map((opening) => ({ ...opening, enabled: false }));
    const hoursResult = validateStep("hours", hours);
    expect(hoursResult.ok).toBe(false);
    if (!hoursResult.ok) expect(hoursResult.errors.openings).toBe("hours_empty");
  });

  it("bypasses skipped steps and still rejects an unfinished payment", () => {
    const data = defaultOnboardingData();
    data.plan.planId = "business";
    data.checkout = { billingName: "Ana Pop", billingEmail: "ana@salon.example", acceptTerms: true };
    const skips = skipped(
      ["business", "catalog", "agent", "hours", "marketing", "website", "whatsapp", "phone"],
      at,
    );
    expect(validateStep("business", data).ok).toBe(false);
    expect(validateAll(data, skips)).toEqual({ ok: true });
    expect(validateAll(data)).toMatchObject({ ok: false, stepId: "business" });
    expect(buildCheckoutPayload({ tenantId: "ten_1", data, skips })?.planId).toBe("business");
    expect(buildCheckoutPayload({ tenantId: "ten_1", data })?.planId).toBeUndefined();

    data.checkout.acceptTerms = false;
    const payment = validateAll(data, skips);
    expect(payment.ok).toBe(false);
    if (!payment.ok) expect(payment.stepId).toBe("checkout");

    const tampered = normalizeOnboardingSkips({
      steps: { checkout: at, plan: at, hours: "not-a-date" },
      skipAllAt: "yesterday",
    });
    expect(tampered.steps).toEqual({ plan: at });
    expect(tampered.skipAllAt).toBeNull();
    expect(validateAll(ready(), tampered).ok).toBe(true);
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

describe("catalog row identity", () => {
  it("gives every new row its own id and keeps stored ids, including a short or invalid duration", () => {
    const first = emptyCatalogItem();
    const second = emptyCatalogItem();
    expect(first.id).not.toBe(second.id);
    expect(catalogItemId("  row-a  ")).toBe("row-a");
    expect(catalogItemId("")).not.toBe("");

    const loaded = normalizeOnboardingData({
      catalog: {
        items: [
          { id: "row-a", name: "Tuns", durationMin: 30, price: 10, currency: "RON", note: "" },
          { name: "Vopsit", durationMin: 5, price: 20, currency: "RON", note: "" },
          { id: "row-c", name: "Scurt", durationMin: 0, price: 15, currency: "RON", note: "" },
        ],
      },
    });
    expect(loaded.catalog.items.map((item) => item.id)[0]).toBe("row-a");
    expect(loaded.catalog.items[1]?.id).toBeTruthy();
    expect(loaded.catalog.items[1]?.id).not.toBe("row-a");
    expect(loaded.catalog.items[1]?.durationMin).toBe(5);
    expect(loaded.catalog.items[2]).toMatchObject({ id: "row-c", durationMin: 0 });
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
    expect(store.getItem(ONBOARDING_STORAGE_KEY)).toBeNull();
    expect(readStoredProgress(store, progress.tenantId)).toMatchObject({
      stepId: "business",
      sessionKey: progress.sessionKey,
      data: { plan: { planId: "business" } },
    });
    const withSkips = persisted({
      stepId: "checkout",
      furthestId: "checkout",
      skips: skipped(["plan", "whatsapp", "phone"], at),
    });
    writeStoredProgress(store, withSkips);
    expect(readStoredProgress(store, withSkips.tenantId)?.skips).toEqual(withSkips.skips);
    const legacy = persisted();
    const legacyRaw = JSON.parse(JSON.stringify(legacy)) as { skips?: unknown };
    delete legacyRaw.skips;
    expect(parsePersisted(legacyRaw)?.skips).toEqual(emptyOnboardingSkips());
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
    expect(chooseResume(server, local, "ten_salon")?.stepId).toBe("website");
    expect(chooseResume(server, { ...local, updatedAt: server.updatedAt }, "ten_salon")?.stepId).toBe("hours");
    expect(chooseResume(null, local, "ten_salon")?.stepId).toBe("website");
    expect(chooseResume(server, null, "ten_salon")?.stepId).toBe("hours");
  });

  it("keeps a draft inside its own account and ignores a newer foreign one", () => {
    const memory = new Map<string, string>();
    const store = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => void memory.set(key, value),
      removeItem: (key: string) => void memory.delete(key),
    };
    const foreign = persisted({
      tenantId: "ten_other",
      updatedAt: "2099-01-01T00:00:00.000Z",
      stepId: "checkout",
      status: "ready_for_checkout",
    });
    store.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(foreign));
    store.setItem(storageKeyForTenant("ten_salon"), JSON.stringify(foreign));
    expect(readStoredProgress(store, "ten_salon")).toBeNull();
    expect(storageKeyForTenant("ten_salon")).toBe("redline.onboarding.v1.ten_salon");
    expect(parsePersisted({ ...foreign, tenantId: "" })).toBeNull();

    const server = persisted({ stepId: "plan", revision: 2, updatedAt: "2026-12-10T12:00:00.000Z" });
    const local = persisted({
      tenantId: "ten_other",
      stepId: "checkout",
      updatedAt: "2099-01-01T00:00:00.000Z",
    });
    expect(chooseResume(server, local, "ten_salon")?.stepId).toBe("plan");
    expect(chooseResume(null, local, "ten_salon")).toBeNull();
  });

  it("rejects a stale revision so an older save cannot replace ready_for_checkout", () => {
    expect(decideDraftWrite({ storedRevision: null, incomingRevision: 0 })).toEqual({ accept: true, revision: 1 });
    expect(decideDraftWrite({ storedRevision: 2, incomingRevision: 2 })).toEqual({ accept: true, revision: 3 });
    expect(decideDraftWrite({ storedRevision: 2, incomingRevision: 1 })).toEqual({
      accept: false,
      reason: "stale",
      revision: 2,
    });
    expect(decideDraftWrite({ storedRevision: null, incomingRevision: 4 })).toEqual({
      accept: false,
      reason: "stale",
      revision: 0,
    });
  });
});

describe("checkout handoff", () => {
  it("builds the two plan prices and refuses to claim a payment", async () => {
    expect(ONBOARDING_STEP_IDS[0]).toBe("plan");
    expect(ONBOARDING_STEP_IDS.at(-1)).toBe("checkout");
    expect(ro.onboarding.skip).toBe("Sari peste");
    expect(ro.onboarding.skipAll).toBe("Sari peste tot");
    expect(ro.onboarding.soon).toBe("În curând");
    expect(ro.onboarding.steps.whatsapp.description).toContain("fără conectare");
    expect(ro.onboarding.steps.phone.label).toBe("Phone AI");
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

  it("never copies the chosen plan onto the tenant, and a failed setup has no handoff", async () => {
    expect(isSellablePlan("business")).toBe(true);
    expect(isSellablePlan("premium")).toBe(true);
    expect(isSellablePlan("start")).toBe(false);
    expect(isSellablePlan("")).toBe(false);
    const patch = tenantFieldsFromOnboarding(ready("premium"));
    expect(patch).toEqual({ name: "Salon Iris" });
    expect(patch).not.toHaveProperty("subscriptionPlan");
    expect(patch).not.toHaveProperty("monthlyPricePence");

    expect(checkoutResultFromSetup(null)).toEqual({ ok: true, handoff: "prepare" });
    expect(checkoutResultFromSetup(new OnboardingSetupError("invalid_plan", 1))).toEqual({
      ok: false,
      errorCode: "invalid_plan",
      handoff: null,
      revision: 1,
    });
    expect(checkoutResultFromSetup(new Error("db down"))).toMatchObject({
      ok: false,
      errorCode: "setup_failed",
      handoff: null,
    });

    const calls: string[] = [];
    let tenantData: unknown;
    const tx: OnboardingSetupTx = {
      onboardingDraft: {
        findUnique: async () => ({ revision: 1 }),
        upsert: async () => {
          calls.push("draft");
        },
      },
      agentProfile: {
        findFirst: async () => ({ servicesJson: "[]" }),
        updateMany: async () => {
          calls.push("agent");
        },
      },
      availabilityRule: {
        deleteMany: async () => {
          calls.push("deleteHours");
        },
        createMany: async () => {
          calls.push("createHours");
          throw new Error("hours failed");
        },
      },
      tenant: {
        update: async (args) => {
          calls.push("tenant");
          tenantData = args.data;
        },
      },
      integration: {
        updateMany: async () => {
          calls.push("integration");
        },
      },
    };
    const progress = persisted({ revision: 1, status: "ready_for_checkout" });
    await expect(applyOnboardingSetupWith(tx, "ten_salon", ready("premium"), progress)).rejects.toThrow("hours failed");
    expect(calls).toEqual(["agent", "deleteHours", "createHours"]);
    expect(tenantData).toBeUndefined();
    expect(checkoutResultFromSetup(new Error("hours failed")).handoff).toBeNull();

    const staleCalls: string[] = [];
    const staleTx: OnboardingSetupTx = {
      ...tx,
      onboardingDraft: {
        findUnique: async () => ({ revision: 4 }),
        upsert: async () => {
          staleCalls.push("draft");
        },
      },
      agentProfile: {
        findFirst: async () => ({ servicesJson: "[]" }),
        updateMany: async () => {
          staleCalls.push("agent");
        },
      },
      availabilityRule: {
        deleteMany: async () => {
          staleCalls.push("deleteHours");
        },
        createMany: async () => {
          staleCalls.push("createHours");
        },
      },
    };
    await expect(applyOnboardingSetupWith(staleTx, "ten_salon", ready("business"), persisted({ revision: 1 }))).rejects.toBeInstanceOf(
      OnboardingSetupError,
    );
    expect(staleCalls).toEqual([]);
  });

  it("does not overwrite sections the user skipped", async () => {
    const calls: string[] = [];
    let draftJson = "";
    const tx: OnboardingSetupTx = {
      onboardingDraft: {
        findUnique: async () => ({ revision: 1 }),
        upsert: async (args) => {
          calls.push("draft");
          draftJson = String(args.create.dataJson);
        },
      },
      agentProfile: {
        findFirst: async () => ({ servicesJson: "[]" }),
        updateMany: async () => {
          calls.push("agent");
        },
      },
      availabilityRule: {
        deleteMany: async () => {
          calls.push("deleteHours");
        },
        createMany: async () => {
          calls.push("createHours");
        },
      },
      tenant: {
        update: async () => {
          calls.push("tenant");
        },
      },
      integration: {
        updateMany: async (args) => {
          calls.push(args.where.channel);
        },
      },
    };
    const progress = persisted({
      revision: 1,
      stepId: "checkout",
      furthestId: "checkout",
      skips: skipped(["hours", "phone"], at),
    });
    await applyOnboardingSetupWith(tx, "ten_salon", ready("business"), progress);
    expect(calls).toEqual(["agent", "tenant", "whatsapp", "draft"]);
    expect(draftJson).toContain("skipAllAt");
    expect(JSON.parse(draftJson).skips.steps.hours).toBe(at);
    expect(JSON.parse(draftJson).skips.steps).not.toHaveProperty("checkout");
  });
});
