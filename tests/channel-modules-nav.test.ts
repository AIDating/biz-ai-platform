import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import { channelSections } from "@/lib/channel-modules";
import { buildDashboardNavItems } from "@/lib/dashboard-nav-items";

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

const PREMIUM_HREFS = [
  "/dashboard/phone-ai",
  "/dashboard/whatsapp",
  "/dashboard/notificari",
  "/dashboard/programari",
  "/dashboard/clienti",
  "/dashboard/conversatii",
  "/dashboard/widget",
];

describe("dashboard nav: WhatsApp and Phone AI", () => {
  it("lists Command Center items in the approved order (ro)", () => {
    const items = buildDashboardNavItems(ro, "premium");
    expect(items.map((item) => item.href)).toEqual(COMMAND_CENTER_HREFS);
    expect(items.find((item) => item.href === "/dashboard/whatsapp")).toMatchObject({
      label: "WhatsApp",
      icon: "whatsapp",
    });
    expect(items.find((item) => item.href === "/dashboard/phone-ai")).toMatchObject({
      label: "Apeluri AI",
      icon: "phoneAi",
    });
    expect(items.filter((item) => item.badge).map((item) => item.href)).toEqual([]);
    expect(items.every((item) => !item.locked)).toBe(true);
  });

  it("uses the English labels", () => {
    const items = buildDashboardNavItems(en, "premium");
    expect(items.find((item) => item.href === "/dashboard/phone-ai")?.label).toBe("AI Phone Calls");
    expect(items.find((item) => item.href === "/dashboard/whatsapp")?.label).toBe("WhatsApp");
  });

  it("keeps Premium items visible and locked on Business Store", () => {
    const items = buildDashboardNavItems(en, "business");
    expect(items.map((item) => item.href)).toEqual(COMMAND_CENTER_HREFS);
    expect(items.filter((item) => item.locked).map((item) => item.href)).toEqual(PREMIUM_HREFS);
    expect(items.filter((item) => item.badge).map((item) => item.href)).toEqual(PREMIUM_HREFS);
  });
});

describe("channel module sections", () => {
  it("lists the eight WhatsApp subsections in order, in ro and en", () => {
    expect(channelSections("whatsapp", ro).map((s) => s.label)).toEqual([
      "Prezentare",
      "Conversații",
      "Contacte",
      "Mesaje automate",
      "Șabloane",
      "Campanii",
      "Setări integrare",
      "Analitică",
    ]);
    const enSections = channelSections("whatsapp", en);
    expect(enSections.map((s) => s.label)).toEqual([
      "Overview",
      "Conversations",
      "Contacts",
      "Automated Messages",
      "Templates",
      "Campaigns",
      "Integration Settings",
      "Analytics",
    ]);
    expect(enSections.map((s) => s.href)).toEqual([
      "/dashboard/whatsapp",
      "/dashboard/whatsapp/conversations",
      "/dashboard/whatsapp/contacts",
      "/dashboard/whatsapp/automations",
      "/dashboard/whatsapp/templates",
      "/dashboard/whatsapp/campaigns",
      "/dashboard/whatsapp/settings",
      "/dashboard/whatsapp/analytics",
    ]);
  });

  it("lists the eight Phone AI subsections in order, in ro and en", () => {
    expect(channelSections("phoneAi", ro).map((s) => s.label)).toEqual([
      "Prezentare",
      "Istoric apeluri",
      "AI Voice Agent",
      "Numere de telefon",
      "Rutare apeluri",
      "Program de funcționare",
      "Setări voce",
      "Analitică",
    ]);
    const enSections = channelSections("phoneAi", en);
    expect(enSections.map((s) => s.label)).toEqual([
      "Overview",
      "Call History",
      "AI Voice Agent",
      "Phone Numbers",
      "Call Routing",
      "Business Hours",
      "Voice Settings",
      "Analytics",
    ]);
    expect(enSections.map((s) => s.href)).toEqual([
      "/dashboard/phone-ai",
      "/dashboard/phone-ai/calls",
      "/dashboard/phone-ai/agent",
      "/dashboard/phone-ai/numbers",
      "/dashboard/phone-ai/routing",
      "/dashboard/phone-ai/hours",
      "/dashboard/phone-ai/voice",
      "/dashboard/phone-ai/analytics",
    ]);
  });

  it("has the shared channel copy in both dictionaries", () => {
    for (const dict of [ro, en]) {
      expect(dict.channels.notConnected.length).toBeGreaterThan(0);
      expect(dict.channels.setupRequired.length).toBeGreaterThan(0);
      expect(dict.channels.noDataHint.length).toBeGreaterThan(0);
      expect(Object.keys(dict.whatsapp.credentials)).toHaveLength(5);
      expect(Object.keys(dict.phoneAi.credentials)).toHaveLength(4);
    }
    expect(ro.channels.notConnected).toBe("Neconectat");
    expect(en.channels.notConnected).toBe("Not connected");
  });
});
