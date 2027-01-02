import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import {
  PLAN_MONTHLY_PENCE,
  hasPremiumPlan,
  monthlyRecurringRevenuePence,
  normalizePlan,
  planAllowsDashboardPath,
  planForBusinessType,
  priceForPlan,
} from "@/lib/billing";
import { buildDashboardNavItems } from "@/lib/dashboard-nav-items";
import { signupSchema } from "@/lib/validators";

const BUSINESS_STORE_HREFS = [
  "/dashboard",
  "/dashboard/agent",
  "/dashboard/ai-studio",
  "/dashboard/marketing",
  "/dashboard/analytics",
  "/dashboard/integrations",
  "/dashboard/billing",
  "/dashboard/support",
];

const COMMAND_CENTER_HREFS = [
  "/dashboard",
  "/dashboard/agent",
  "/dashboard/ai-studio",
  "/dashboard/marketing",
  "/dashboard/analytics",
  "/dashboard/phone-ai",
  "/dashboard/whatsapp",
  "/dashboard/notificari",
  "/dashboard/programari",
  "/dashboard/clienti",
  "/dashboard/conversatii",
  "/dashboard/widget",
  "/dashboard/integrations",
  "/dashboard/billing",
  "/dashboard/support",
];

const PREMIUM_SERVICES_HREFS = COMMAND_CENTER_HREFS;

const PREMIUM_ONLY_HREFS = [
  "/dashboard/clienti",
  "/dashboard/conversatii",
  "/dashboard/conversatii/abc",
  "/dashboard/programari",
  "/dashboard/widget",
  "/dashboard/whatsapp",
  "/dashboard/whatsapp/settings",
  "/dashboard/notificari",
  "/dashboard/phone-ai",
  "/dashboard/phone-ai/voice",
];

describe("plan ids and legacy Start", () => {
  it("maps legacy start and unknown plans to Business Store", () => {
    expect(normalizePlan("start")).toBe("business");
    expect(normalizePlan("business")).toBe("business");
    expect(normalizePlan("premium")).toBe("premium");
    expect(normalizePlan("")).toBe("business");
    expect(normalizePlan(null)).toBe("business");
  });

  it("prices Business Store at £99 and Premium Services at £199, legacy start at £99", () => {
    expect(PLAN_MONTHLY_PENCE).toEqual({ business: 9900, premium: 19900 });
    expect(priceForPlan("business")).toBe(9900);
    expect(priceForPlan("start")).toBe(9900);
    expect(priceForPlan("premium")).toBe(19900);
    expect(
      monthlyRecurringRevenuePence([
        { status: "active", plan: "start" },
        { status: "active", plan: "premium" },
      ]),
    ).toBe(9900 + 19900);
  });

  it("treats only premium as Premium Services", () => {
    expect(hasPremiumPlan("premium")).toBe(true);
    expect(hasPremiumPlan("business")).toBe(false);
    expect(hasPremiumPlan("start")).toBe(false);
  });
});

describe("signup business type → plan", () => {
  it("maps products to Business Store and services to Premium Services", () => {
    expect(planForBusinessType("products")).toBe("business");
    expect(planForBusinessType("services")).toBe("premium");
  });

  it("requires the business type in the signup form", () => {
    const base = {
      name: "Ana",
      email: "ana@example.com",
      password: "password123",
      businessName: "Salon Ana",
    };
    expect(signupSchema.safeParse(base).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, businessType: "products" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, businessType: "products", acceptLegal: true }).success).toBe(true);
    expect(signupSchema.safeParse({ ...base, businessType: "services", acceptLegal: true }).success).toBe(true);
    expect(signupSchema.safeParse({ ...base, businessType: "other", acceptLegal: true }).success).toBe(false);
  });
});

describe("dashboard nav per plan", () => {
  it.each([
    ["ro", ro],
    ["en", en],
  ] as const)("Business Store sees all fourteen entries, with Premium items locked and badged (%s)", (_locale, dict) => {
    for (const plan of ["business", "start"]) {
      const items = buildDashboardNavItems(dict, plan);
      expect(items.map((item) => item.href)).toEqual(COMMAND_CENTER_HREFS);
      expect(items.filter((item) => !item.locked).map((item) => item.href)).toEqual(BUSINESS_STORE_HREFS);
      expect(items.filter((item) => item.locked).every((item) => item.badge === dict.nav.premium)).toBe(true);
    }
  });

  it.each([
    ["ro", ro],
    ["en", en],
  ] as const)("Premium Services sees all fourteen entries, badge only on Premium Services-only ones (%s)", (_locale, dict) => {
    const items = buildDashboardNavItems(dict, "premium");
    expect(items.map((item) => item.href)).toEqual(PREMIUM_SERVICES_HREFS);
    expect(items.filter((item) => item.badge).map((item) => item.href)).toEqual([]);
    expect(items.every((item) => !item.locked)).toBe(true);
  });

  it("uses the expected labels for the Command Center menu in RO and EN", () => {
    expect(buildDashboardNavItems(ro, "business").map((item) => item.label)).toEqual([
      "Prezentare",
      "Agent AI & Setări",
      "AI Studio",
      "Publicitate / Marketing",
      "Analitică",
      "Apeluri AI",
      "WhatsApp",
      "Notificări",
      "Programări",
      "CRM Clienți",
      "Conversații",
      "Widget website",
      "Integrări",
      "Facturare și facturi",
      "Suport",
    ]);
    expect(buildDashboardNavItems(en, "business").map((item) => item.label)).toEqual([
      "Overview",
      "AI Agent & Settings",
      "AI Studio",
      "Advertising / Marketing",
      "Analytics",
      "AI Phone Calls",
      "WhatsApp",
      "Notifications",
      "Bookings & Appointments",
      "CRM Customers",
      "Conversations",
      "Website Widget",
      "Integrations",
      "Billing & Invoices",
      "Support",
    ]);
  });
});

describe("route gating per plan", () => {
  it("blocks Premium Services-only paths for Business Store and legacy Start", () => {
    for (const plan of ["business", "start"]) {
      for (const path of PREMIUM_ONLY_HREFS) {
        expect(planAllowsDashboardPath(plan, path)).toBe(false);
      }
    }
  });

  it("allows shared sections for every plan and all sections for Premium Services", () => {
    for (const path of BUSINESS_STORE_HREFS) {
      expect(planAllowsDashboardPath("business", path)).toBe(true);
      expect(planAllowsDashboardPath("premium", path)).toBe(true);
    }
    for (const path of PREMIUM_ONLY_HREFS) {
      expect(planAllowsDashboardPath("premium", path)).toBe(true);
    }
  });

  it("does not treat look-alike paths as gated", () => {
    expect(planAllowsDashboardPath("business", "/dashboard/agenti")).toBe(true);
    expect(planAllowsDashboardPath("business", "/dashboard/widgetx")).toBe(true);
    expect(planAllowsDashboardPath("business", "/dashboard/integrations")).toBe(true);
    expect(planAllowsDashboardPath("business", "/dashboard/billing")).toBe(true);
    expect(planAllowsDashboardPath("business", "/dashboard/support")).toBe(true);
  });
});

describe("homepage pricing cards", () => {
  it.each([
    ["ro", ro],
    ["en", en],
  ] as const)("shows two cards, Business Store £99 and Premium Services £199 (%s)", (_locale, dict) => {
    expect(dict.landing.pricing.map((plan) => plan.name)).toEqual([
      "RedLine Business Store",
      "RedLine Premium Services",
    ]);
    expect(dict.landing.pricing.map((plan) => plan.price)).toEqual(["£99", "£199"]);
  });

  it("lists the menu sections on each card", () => {
    const [store, services] = ro.landing.pricing;
    expect(store?.features.map((feature) => feature.label)).toEqual([
      "Prezentare",
      "Servicii",
      "Marketing",
      "Analitică",
      "AI Studio",
    ]);
    expect(services?.features.map((feature) => feature.label)).toEqual([
      "Prezentare",
      "Servicii",
      "Marketing",
      "Analitică",
      "AI Studio",
      "Clienți",
      "Conversații",
      "Programări",
      "Website Connect",
      "WhatsApp",
      "Phone AI",
    ]);
    const [storeEn, servicesEn] = en.landing.pricing;
    expect(storeEn?.features.map((feature) => feature.label)).toEqual([
      "Overview",
      "Services",
      "Marketing",
      "Analytics",
      "AI Studio",
    ]);
    expect(servicesEn?.features).toHaveLength(11);
  });

  it("no longer mentions the Start plan or £49 on the homepage", () => {
    for (const dict of [ro, en]) {
      const text = JSON.stringify(dict.landing) + dict.meta.description;
      expect(text).not.toMatch(/£49/);
      expect(dict.landing.pricing.some((plan) => plan.name === "Start")).toBe(false);
    }
  });
});
