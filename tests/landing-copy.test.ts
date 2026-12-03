import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";

const PLATFORMS = ["Facebook", "Instagram", "TikTok", "YouTube", "Google Ads"] as const;

const FEATURE_ICONS = ["messages", "calendar", "widget", "megaphone", "chart", "bell"] as const;

/** Plan cards stay on the subscription-plans branch. Lock the current copy here. */
const PRICING_RO = [
  {
    name: "Start",
    price: "£49",
    period: "/ lună",
    blurb: "Pentru a vedea firul social → date → asistent pe site.",
    features: ["1 afacere", "Widget pe site", "Răspunsuri demonstrative", "Calendar de bază"],
    cta: "Alege Start",
    featured: false,
  },
  {
    name: "Business",
    price: "£99",
    period: "/ lună",
    blurb: "Pentru saloane și ateliere care vor răspunsuri reale și programări.",
    features: ["Model AI real", "Clienți și conversații", "Programări fără dubluri", "Pregătit pentru canale"],
    cta: "Alege Business",
    featured: true,
  },
  {
    name: "Premium",
    price: "£199",
    period: "/ lună",
    blurb: "Când TikTok, Facebook, Instagram și YouTube trebuie pe același asistent.",
    features: ["Mai multe canale: TikTok, Facebook, Instagram, YouTube", "Prioritate la răspuns", "Spațiu pentru volum", "Suport dedicat"],
    cta: "Alege Premium",
    featured: false,
  },
];

const PRICING_EN = [
  {
    name: "Start",
    price: "£49",
    period: "/ month",
    blurb: "See the social → data → assistant thread on your site.",
    features: ["1 business", "Website widget", "Demo replies", "Basic calendar"],
    cta: "Choose Start",
    featured: false,
  },
  {
    name: "Business",
    price: "£99",
    period: "/ month",
    blurb: "For salons and shops that want real replies and bookings.",
    features: ["Live AI model", "Customers and chats", "No double bookings", "Channel-ready"],
    cta: "Choose Business",
    featured: true,
  },
  {
    name: "Premium",
    price: "£199",
    period: "/ month",
    blurb: "When TikTok, Facebook, Instagram, and YouTube need the same assistant.",
    features: ["More channels: TikTok, Facebook, Instagram, YouTube", "Reply priority", "Room for volume", "Dedicated support"],
    cta: "Choose Premium",
    featured: false,
  },
];

function descriptive(dict: typeof ro) {
  const landing = dict.landing;
  return [
    dict.meta.title,
    dict.meta.description,
    landing.eyebrow,
    landing.title,
    landing.subtitle,
    landing.detail,
    landing.primary,
    landing.secondary,
    landing.network.flow,
    landing.network.socials,
    landing.network.database,
    landing.network.assistant,
    landing.network.widget,
    landing.featuresTitle,
    ...landing.features.flatMap((feature) => [feature.icon, feature.title, feature.body]),
    landing.stepsTitle,
    ...landing.steps.flatMap((step) => [step.title, step.body]),
    landing.pricingTitle,
    landing.pricingSubtitle,
  ].join("\n");
}

function sentenceCount(value: string) {
  return value
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean).length;
}

describe("homepage copy", () => {
  it("leaves the subscription plan cards untouched", () => {
    expect(ro.landing.pricing).toEqual(PRICING_RO);
    expect(en.landing.pricing).toEqual(PRICING_EN);
  });

  it("keeps Romanian and English in the same four-section shape", () => {
    expect(ro.landing.features.map((feature) => feature.icon)).toEqual([...FEATURE_ICONS]);
    expect(en.landing.features.map((feature) => feature.icon)).toEqual([...FEATURE_ICONS]);
    expect(ro.landing.steps).toHaveLength(3);
    expect(en.landing.steps).toHaveLength(3);
    expect(ro.landing.eyebrow).toBe("Ce este RedLine");
    expect(en.landing.eyebrow).toBe("What RedLine is");
    expect(ro.landing.featuresTitle).toBe("Ce face pentru tine");
    expect(en.landing.featuresTitle).toBe("What it does for you");
    expect(ro.landing.stepsTitle).toBe("Cum funcționează");
    expect(en.landing.stepsTitle).toBe("How it works");
    expect(ro.landing.pricingTitle).toBe("Prețuri");
    expect(en.landing.pricingTitle).toBe("Pricing");
    expect(ro.landing.primary).toBe("Creează cont");
    expect(en.landing.primary).toBe("Create account");
    expect(ro.landing.secondary).toBe("Vezi demo");
    expect(en.landing.secondary).toBe("View demo");
  });

  it("names every required capability in Romanian", () => {
    const copy = descriptive(ro);
    expect(copy).toMatch(/Platformă de marketing AI/);
    expect(copy).toMatch(/afaceri mici/);
    expect(copy).toMatch(/saloane/);
    expect(copy).toMatch(/clinici/);
    expect(copy).toMatch(/ateliere/);
    expect(copy).toMatch(/servicii locale/);
    expect(copy).toMatch(/Agentul preia chatul și programările/);
    expect(copy).toMatch(/fără suprapuneri/);
    expect(copy).toMatch(/Widget de chat pe site/);
    expect(copy).toMatch(/Analytics cu grafice/);
    expect(copy).toMatch(/performanța anunțurilor/);
    expect(copy).toMatch(/email și SMS/);
    expect(copy).toMatch(/£49\/lună/);
    expect(ro.landing.features.map((feature) => feature.title)).toEqual([
      "Agent AI pentru conversații și clienți",
      "Programări fără suprapuneri",
      "Widget de chat pe site",
      "Promovare pe 5 platforme",
      "Analytics cu grafice",
      "Notificări automate pe email și SMS",
    ]);
    for (const name of PLATFORMS) {
      expect(ro.landing.detail).toContain(name);
      expect(ro.landing.features[3]?.body).toContain(name);
      expect(ro.landing.steps[2]?.body).toContain(name);
    }
  });

  it("names every required capability in English", () => {
    const copy = descriptive(en);
    expect(copy).toMatch(/AI marketing platform/);
    expect(copy).toMatch(/small businesses/);
    expect(copy).toMatch(/salons/);
    expect(copy).toMatch(/clinics/);
    expect(copy).toMatch(/workshops/);
    expect(copy).toMatch(/local services/);
    expect(copy).toMatch(/conflict-free bookings/);
    expect(copy).toMatch(/chats/);
    expect(copy).toMatch(/Website chat widget/);
    expect(copy).toMatch(/Analytics with charts/);
    expect(copy).toMatch(/ad performance/);
    expect(copy).toMatch(/email and SMS/);
    expect(copy).toMatch(/£49\/month/);
    expect(en.landing.features.map((feature) => feature.title)).toEqual([
      "AI agent for chats and leads",
      "Conflict-free appointments",
      "Website chat widget",
      "Promotion on 5 platforms",
      "Analytics with charts",
      "Automated email and SMS notifications",
    ]);
    for (const name of PLATFORMS) {
      expect(en.landing.detail).toContain(name);
      expect(en.landing.features[3]?.body).toContain(name);
      expect(en.landing.steps[2]?.body).toContain(name);
    }
  });

  it("keeps the intro, cards, and steps to one sentence each", () => {
    for (const dict of [ro, en]) {
      expect(sentenceCount(dict.landing.subtitle)).toBe(1);
      expect(sentenceCount(dict.landing.detail)).toBe(1);
      expect(sentenceCount(dict.landing.pricingSubtitle)).toBe(1);
      expect(dict.landing.detail.length).toBeLessThan(220);
      for (const feature of dict.landing.features) {
        expect(sentenceCount(feature.body)).toBe(1);
        expect(feature.body.length).toBeLessThan(140);
      }
      for (const step of dict.landing.steps) {
        expect(sentenceCount(step.body)).toBe(1);
        expect(step.body.length).toBeLessThan(180);
      }
    }
  });

  it("renders what it is, what it does, how it works, then pricing", () => {
    const page = readFileSync(path.join(process.cwd(), "src/app/page.tsx"), "utf8");
    const order = ["what", "does", "how", "pricing"].map((id) => page.indexOf(`data-section="${id}"`));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const featuresAt = page.indexOf("dict.landing.featuresTitle");
    const stepsAt = page.indexOf("dict.landing.stepsTitle");
    const pricingAt = page.indexOf("dict.landing.pricingTitle");
    expect(featuresAt).toBeGreaterThan(-1);
    expect(featuresAt).toBeLessThan(stepsAt);
    expect(stepsAt).toBeLessThan(pricingAt);
    expect(page).toContain('from "lucide-react"');
    expect(page).toContain("dict.meta.title");
    expect(page).toContain("dict.landing.detail");
  });

  it("shows the website widget and all five platforms in the hero diagram", () => {
    const hero = readFileSync(path.join(process.cwd(), "src/components/network-hero.tsx"), "utf8");
    for (const name of PLATFORMS) expect(hero).toContain(`"${name}"`);
    expect(hero).toContain("labels.widget");
    expect(hero).not.toContain("TikTok, Facebook, and Instagram");
  });

  it("uses the Romanian product description as the default document metadata", () => {
    const layout = readFileSync(path.join(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(layout).toContain("ro.meta.title");
    expect(layout).toContain("ro.meta.description");
    expect(ro.meta.description).toMatch(/Platformă de marketing AI/);
    expect(en.meta.description).toMatch(/AI marketing platform/);
  });
});
