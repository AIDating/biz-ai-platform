import { describe, expect, it } from "vitest";
import { PRICING_FEATURE_ICONS } from "@/components/pricing-feature-icons";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";

const ANALYTICS = {
  ro: "Analytics cu grafice (exclusiv Premium): impresii, click-uri, costuri, reach, frecvență, top anunțuri, clasament servicii",
  en: "Analytics with charts (Premium only): impressions, clicks, spend, reach, frequency, top ads, services leaderboard",
} as const;

const AUTOMATED = {
  ro: "Postări automate cu aprobare (exclusiv Premium)",
  en: "Automated posts with approval (Premium only)",
} as const;

const MANUAL = {
  ro: "Facebook, Instagram, TikTok — postări manuale (fără publicare automată)",
  en: "Facebook, Instagram, TikTok — manual posting (no automated publishing)",
} as const;

const EXPECTED = {
  ro: {
    period: "/ lună",
    start: ["Agent cu chat demo", "Calendar de programări", "Notificări de bază", "Widget pe site"],
    business: ["Model AI real", "Clienți și conversații", "Programări fără suprapuneri", MANUAL.ro],
    premium: [
      "Marketing AI agent",
      "Toate cele 5 platforme: Facebook, Instagram, TikTok, YouTube, Google Ads",
      ANALYTICS.ro,
      AUTOMATED.ro,
      "Panoul de admin",
      "Notificări de plăți",
      "Programări cu reminder la 4 ore",
      "Widget pe site",
      "Orice funcție viitoare adăugată",
    ],
  },
  en: {
    period: "/ month",
    start: ["Demo chat AI agent", "Booking calendar", "Basic notifications", "Website widget"],
    business: ["Live AI model", "Customers and conversations", "No double bookings", MANUAL.en],
    premium: [
      "Marketing AI agent",
      "All 5 platforms: Facebook, Instagram, TikTok, YouTube, Google Ads",
      ANALYTICS.en,
      AUTOMATED.en,
      "Admin panel",
      "Payment notifications",
      "Appointments with 4-hour reminder",
      "Website widget",
      "Every future feature added",
    ],
  },
} as const;

const ICONS = {
  start: ["messageCircle", "calendar", "bell", "globe"],
  business: ["sparkles", "users", "calendarCheck", "share2"],
  premium: ["bot", "megaphone", "barChart3", "send", "shield", "creditCard", "bellRing", "globe", "rocket"],
} as const;

function plan(dict: typeof ro, name: string) {
  const found = dict.landing.pricing.find((item) => item.name === name);
  if (!found) throw new Error(`Missing plan ${name}`);
  return found;
}

function cardText(item: { blurb: string; features: { label: string }[] }) {
  return [item.blurb, ...item.features.map((feature) => feature.label)].join("\n");
}

describe("subscription plans", () => {
  it("lists the same three tiers, prices, and featured flag in RO and EN", () => {
    for (const dict of [ro, en]) {
      expect(dict.landing.pricing.map((item) => item.name)).toEqual(["Start", "Business", "Premium"]);
      expect(plan(dict, "Start")).toMatchObject({ price: "£49", featured: false });
      expect(plan(dict, "Business")).toMatchObject({ price: "£99", featured: true });
      expect(plan(dict, "Premium")).toMatchObject({ price: "£199", featured: false });
    }
    expect(plan(ro, "Start").period).toBe("/ lună");
    expect(plan(en, "Start").period).toBe("/ month");
    expect(ro.landing.pricing.map((item) => item.period)).toEqual(["/ lună", "/ lună", "/ lună"]);
    expect(en.landing.pricing.map((item) => item.period)).toEqual(["/ month", "/ month", "/ month"]);
  });

  it.each([
    ["ro", ro],
    ["en", en],
  ] as const)("matches the exact %s feature lines and shared icon keys", (locale, dict) => {
    const expected = EXPECTED[locale];
    const start = plan(dict, "Start");
    const business = plan(dict, "Business");
    const premium = plan(dict, "Premium");

    expect(start.features.map((feature) => feature.label)).toEqual([...expected.start]);
    expect(business.features.map((feature) => feature.label)).toEqual([...expected.business]);
    expect(premium.features.map((feature) => feature.label)).toEqual([...expected.premium]);

    expect(start.features.map((feature) => feature.icon)).toEqual([...ICONS.start]);
    expect(business.features.map((feature) => feature.icon)).toEqual([...ICONS.business]);
    expect(premium.features.map((feature) => feature.icon)).toEqual([...ICONS.premium]);

    for (const feature of [...start.features, ...business.features, ...premium.features]) {
      expect(feature.icon in PRICING_FEATURE_ICONS).toBe(true);
    }
  });

  it("keeps icon keys aligned between Romanian and English", () => {
    for (const name of ["Start", "Business", "Premium"] as const) {
      expect(plan(ro, name).features.map((feature) => feature.icon)).toEqual(
        plan(en, name).features.map((feature) => feature.icon),
      );
    }
  });

  it("keeps analytics with charts on Premium only", () => {
    const roPremium = plan(ro, "Premium").features.find((feature) => feature.icon === "barChart3");
    const enPremium = plan(en, "Premium").features.find((feature) => feature.icon === "barChart3");
    expect(roPremium).toMatchObject({ label: ANALYTICS.ro, badge: "PREMIUM" });
    expect(enPremium).toMatchObject({ label: ANALYTICS.en, badge: "PREMIUM" });

    for (const label of [ANALYTICS.ro, ANALYTICS.en]) {
      expect(label).toMatch(/impresii|impressions/);
      expect(label).toMatch(/click-uri|clicks/);
      expect(label).toMatch(/costuri|spend/);
      expect(label).toMatch(/reach/);
      expect(label).toMatch(/frecvență|frequency/);
      expect(label).toMatch(/top anunțuri|top ads/);
      expect(label).toMatch(/clasament servicii|services leaderboard/);
    }

    for (const dict of [ro, en]) {
      for (const name of ["Start", "Business"] as const) {
        const item = plan(dict, name);
        const text = cardText(item).toLowerCase();
        expect(text).not.toMatch(/analytics|grafice|impresii|impressions|leaderboard|clasament/);
        expect(item.features.every((feature) => feature.badge == null)).toBe(true);
      }
      const premiumBadges = plan(dict, "Premium").features.filter((feature) => feature.badge);
      expect(premiumBadges.map((feature) => feature.icon)).toEqual(["barChart3"]);
    }
  });

  it("says Business posts manually and keeps automated posts on Premium", () => {
    const roBusiness = cardText(plan(ro, "Business"));
    const enBusiness = cardText(plan(en, "Business"));
    expect(roBusiness).toContain("postări manuale");
    expect(roBusiness).toContain("fără publicare automată");
    expect(roBusiness).toContain("se publică manual, nu automat");
    expect(roBusiness).not.toContain("postări automate");
    expect(enBusiness).toContain("manual posting");
    expect(enBusiness).toContain("no automated publishing");
    expect(enBusiness).toContain("published manually, not automatically");
    expect(enBusiness.toLowerCase()).not.toContain("automated posts");

    expect(plan(ro, "Business").blurb).toMatch(/peste start/i);
    expect(plan(en, "Business").blurb).toMatch(/builds on start/i);

    expect(plan(ro, "Premium").features.map((feature) => feature.label)).toContain(AUTOMATED.ro);
    expect(plan(en, "Premium").features.map((feature) => feature.label)).toContain(AUTOMATED.en);
    expect(cardText(plan(ro, "Start"))).not.toMatch(/postări automate|automated posts/i);
    expect(cardText(plan(en, "Start"))).not.toMatch(/automated posts/i);
  });

  it("names Marketing AI agent on Premium in both languages", () => {
    for (const dict of [ro, en]) {
      const premium = plan(dict, "Premium");
      expect(premium.blurb).toContain("Marketing AI agent");
      expect(premium.features.map((feature) => feature.label)).toContain("Marketing AI agent");
      for (const feature of premium.features) {
        if (/agent/i.test(feature.label)) expect(feature.label).toBe("Marketing AI agent");
      }
      expect(premium.blurb).not.toMatch(/(?<!Marketing )AI agent/);
    }
    for (const name of ["Start", "Business"] as const) {
      expect(cardText(plan(ro, name))).not.toContain("Marketing AI agent");
      expect(cardText(plan(en, name))).not.toContain("Marketing AI agent");
    }
  });
});
