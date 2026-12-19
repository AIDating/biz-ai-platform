import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import { isPremiumServicesPath, planAllowsDashboardPath, priceForPlan } from "@/lib/billing";
import { paymentsForTenant } from "@/lib/billing-hub";
import { buildDashboardNavItems } from "@/lib/dashboard-nav-items";
import {
  channelIntegrationStatus,
  klingIntegrationStatus,
  marketingIntegrationStatus,
  openaiIntegrationStatus,
  widgetIntegrationStatus,
} from "@/lib/integrations-hub";
import { localizeActivityDetail } from "@/lib/activity-labels";
import { SUPPORT_GUIDES } from "@/lib/support-hub";

describe("Stage 4 account hubs stay available on both plans", () => {
  it("does not add the hubs to Premium Services path gates", () => {
    for (const path of ["/dashboard/integrations", "/dashboard/billing", "/dashboard/support"]) {
      expect(isPremiumServicesPath(path)).toBe(false);
      expect(planAllowsDashboardPath("business", path)).toBe(true);
      expect(planAllowsDashboardPath("premium", path)).toBe(true);
    }
  });

  it("keeps the three hubs unlocked at the bottom of the Business menu", () => {
    const items = buildDashboardNavItems(en, "business");
    expect(items.slice(-3).map((item) => item.href)).toEqual([
      "/dashboard/integrations",
      "/dashboard/billing",
      "/dashboard/support",
    ]);
    expect(items.slice(-3).every((item) => item.group === "account" && !item.locked && !item.badge)).toBe(true);
  });
});

describe("integration status comes from stored configuration", () => {
  it("reports OpenAI from the platform key mode", () => {
    expect(openaiIntegrationStatus("openai")).toBe("platform_ready");
    expect(openaiIntegrationStatus("mock")).toBe("demo");
  });

  it("reports Kling, marketing, and channel states without inventing a connection", () => {
    expect(klingIntegrationStatus({ hasKey: false, connected: false })).toBe("not_connected");
    expect(klingIntegrationStatus({ hasKey: true, connected: false })).toBe("keys_saved");
    expect(klingIntegrationStatus({ hasKey: true, connected: true })).toBe("connected");
    expect(marketingIntegrationStatus({ connected: false, source: "none" })).toBe("not_connected");
    expect(marketingIntegrationStatus({ connected: false, source: "env" })).toBe("not_connected");
    expect(marketingIntegrationStatus({ connected: false, source: "tenant" })).toBe("keys_saved");
    expect(marketingIntegrationStatus({ connected: true, source: "env" })).toBe("connected");
    expect(marketingIntegrationStatus({ connected: true, source: "tenant" })).toBe("connected");
    expect(channelIntegrationStatus({ enabled: false, hasCredentials: false })).toBe("not_connected");
    expect(channelIntegrationStatus({ enabled: false, hasCredentials: true })).toBe("keys_saved");
    expect(channelIntegrationStatus({ enabled: true, hasCredentials: true })).toBe("connected");
  });

  it("does not treat a Business widget as connected", () => {
    expect(widgetIntegrationStatus({ premium: false, publicKey: "pk_live" })).toBe("not_connected");
    expect(widgetIntegrationStatus({ premium: true, publicKey: "pk_live" })).toBe("key_issued");
    expect(widgetIntegrationStatus({ premium: true, publicKey: "" })).toBe("not_connected");
  });
});

describe("billing hub payment scope", () => {
  it("keeps only the signed-in tenant's payment rows", () => {
    const rows = [
      { tenantId: "iris", invoiceRef: "INV-IRIS-003" },
      { tenantId: "clinica", invoiceRef: "INV-CLINICA-002" },
    ];
    expect(paymentsForTenant(rows, "iris").map((row) => row.invoiceRef)).toEqual(["INV-IRIS-003"]);
    expect(paymentsForTenant(rows, "")).toEqual([]);
  });

  it("prices Business at £99 and Premium at £199", () => {
    expect(priceForPlan("business")).toBe(9900);
    expect(priceForPlan("premium")).toBe(19900);
  });
});

describe("appointment activity details keep service names", () => {
  it("does not translate a service name that matches a status key", () => {
    expect(
      localizeActivityDetail({ kind: "appointment", title: "Ana", detail: "phone" }, en),
    ).toBe("phone");
    expect(
      localizeActivityDetail(
        { kind: "appointment", title: "Ana", detail: "booked", detailIsStatus: true },
        en,
      ),
    ).toBe("Booked");
  });
});

describe("support guides point at real routes", () => {
  it("lists only existing dashboard and onboarding paths", () => {
    expect(SUPPORT_GUIDES.map((guide) => guide.href)).toEqual([
      "/dashboard",
      "/dashboard/agent",
      "/dashboard/ai-studio",
      "/dashboard/marketing",
      "/dashboard/analytics",
      "/dashboard/phone-ai",
      "/dashboard/whatsapp",
      "/dashboard/programari",
      "/dashboard/clienti",
      "/dashboard/conversatii",
      "/dashboard/widget",
      "/dashboard/integrations",
      "/dashboard/billing",
      "/onboarding",
    ]);
  });

  it("keeps RO and EN hub copy aligned", () => {
    expect(Object.keys(ro.integrationsHub.cards)).toEqual(Object.keys(en.integrationsHub.cards));
    expect(Object.keys(ro.supportHub.guides)).toEqual(Object.keys(en.supportHub.guides));
    expect(ro.nav.integrations).toBe("Integrări");
    expect(en.nav.billing).toBe("Billing & Invoices");
  });
});
