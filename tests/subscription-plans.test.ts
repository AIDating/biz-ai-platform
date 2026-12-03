import { describe, expect, it } from "vitest";
import { PRICING_FEATURE_ICONS } from "@/components/pricing-feature-icons";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";

const STORE = "RedLine Business Store";
const SERVICES = "RedLine Premium Services";

const EXPECTED = {
  ro: {
    period: "/ lună",
    store: ["Prezentare", "Servicii", "Marketing", "Analitică", "AI Studio"],
    services: [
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
    ],
  },
  en: {
    period: "/ month",
    store: ["Overview", "Services", "Marketing", "Analytics", "AI Studio"],
    services: [
      "Overview",
      "Services",
      "Marketing",
      "Analytics",
      "AI Studio",
      "Customers",
      "Conversations",
      "Appointments",
      "Website Connect",
      "WhatsApp",
      "Phone AI",
    ],
  },
} as const;

const ICONS = {
  store: ["layoutDashboard", "bot", "megaphone", "barChart3", "clapperboard"],
  services: [
    "layoutDashboard",
    "bot",
    "megaphone",
    "barChart3",
    "clapperboard",
    "users",
    "messagesSquare",
    "calendarDays",
    "code2",
    "messageCircle",
    "phoneCall",
  ],
} as const;

function plan(dict: typeof ro, name: string) {
  const found = dict.landing.pricing.find((item) => item.name === name);
  if (!found) throw new Error(`Missing plan ${name}`);
  return found;
}

describe("subscription plans", () => {
  it("lists the two tiers, prices, and featured flag in RO and EN", () => {
    for (const dict of [ro, en]) {
      expect(dict.landing.pricing.map((item) => item.name)).toEqual([STORE, SERVICES]);
      expect(plan(dict, STORE)).toMatchObject({ price: "£99", featured: false });
      expect(plan(dict, SERVICES)).toMatchObject({ price: "£199", featured: true });
    }
    expect(ro.landing.pricing.map((item) => item.period)).toEqual(["/ lună", "/ lună"]);
    expect(en.landing.pricing.map((item) => item.period)).toEqual(["/ month", "/ month"]);
  });

  it.each([
    ["ro", ro],
    ["en", en],
  ] as const)("matches the %s menu sections and icon keys on each card", (locale, dict) => {
    const expected = EXPECTED[locale];
    const store = plan(dict, STORE);
    const services = plan(dict, SERVICES);

    expect(store.features.map((feature) => feature.label)).toEqual([...expected.store]);
    expect(services.features.map((feature) => feature.label)).toEqual([...expected.services]);
    expect(store.features.map((feature) => feature.icon)).toEqual([...ICONS.store]);
    expect(services.features.map((feature) => feature.icon)).toEqual([...ICONS.services]);

    for (const feature of [...store.features, ...services.features]) {
      expect(feature.icon in PRICING_FEATURE_ICONS).toBe(true);
      expect(feature.badge).toBeNull();
    }
  });

  it("keeps icon keys aligned between Romanian and English", () => {
    for (const name of [STORE, SERVICES] as const) {
      expect(plan(ro, name).features.map((feature) => feature.icon)).toEqual(
        plan(en, name).features.map((feature) => feature.icon),
      );
    }
  });

  it("says each plan is for products or services and drops the old Start plan", () => {
    expect(plan(ro, STORE).blurb).toMatch(/produse/);
    expect(plan(ro, SERVICES).blurb).toMatch(/servicii/);
    expect(plan(en, STORE).blurb).toMatch(/products/);
    expect(plan(en, SERVICES).blurb).toMatch(/services/);
    for (const dict of [ro, en]) {
      const text = JSON.stringify(dict.landing.pricing);
      expect(text).not.toMatch(/£49/);
      expect(text).not.toMatch(/exclusiv Premium|Premium only/);
    }
  });
});
