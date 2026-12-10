import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";

const PLATFORMS = ["Facebook", "Instagram", "TikTok", "YouTube", "Google Ads"] as const;

const FEATURE_ICONS = ["messages", "calendar", "widget", "megaphone", "chart", "bell"] as const;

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
  it("shows the two plan cards, RedLine Business Store and RedLine Premium Services", () => {
    for (const dict of [ro, en]) {
      expect(dict.landing.pricing.map((plan) => plan.name)).toEqual([
        "RedLine Business Store",
        "RedLine Premium Services",
      ]);
      expect(dict.landing.pricing.map((plan) => plan.price)).toEqual(["£99", "£199"]);
    }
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
    expect(copy).toMatch(/£99\/lună/);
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
    expect(copy).toMatch(/£99\/month/);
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

  it("renders variant 1: hero, capability guide, eight bilingual steps, then pricing", () => {
    const page = readFileSync(path.join(process.cwd(), "src/app/page.tsx"), "utf8");
    const homepage = readFileSync(path.join(process.cwd(), "src/components/homepage-v1/homepage-v1.tsx"), "utf8");
    expect(page).toContain("HomepageV1");
    const order = ["<h1>", 'id="ce-face"', 'id="cum"', 'id="preturi"', 'id="planuri"'].map((id) => homepage.indexOf(id));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(ro.homepage.line3).toBe("pentru toate afacerile.");
    expect(en.homepage.line3).toBe("platform for every business.");
    expect(homepage).toContain("{t.line3}");
    expect(homepage).toContain("hero-audience");
    expect(homepage.match(/className="cap-group-title reveal"/g)).toHaveLength(4);
    expect(homepage.match(/className="n"/g)).toHaveLength(8);
    expect(homepage).not.toContain('className="step-en"');
    expect(page).toContain("dict.meta.title");
  });

  it("links the public homepage to the real routes and hides prototype and demo-account footer text", () => {
    const homepage = readFileSync(path.join(process.cwd(), "src/components/homepage-v1/homepage-v1.tsx"), "utf8");
    expect(homepage).toContain('href="/login"');
    expect(homepage).toContain('href="/signup"');
    expect(homepage).toContain("data-demo-open");
    expect(homepage).toContain('id="demo-lightbox"');
    expect(homepage).toContain('src="/dashboard-main.webp"');
    expect(homepage).not.toContain('href="#"');
    expect(homepage).not.toContain("Prototip de design");
    expect(homepage).not.toContain("dict.landing.clinicPassword");
  });

  it("puts a dark locale switch in the header and leaves the final signup button", () => {
    const homepage = readFileSync(path.join(process.cwd(), "src/components/homepage-v1/homepage-v1.tsx"), "utf8");
    const header = homepage.slice(homepage.indexOf("<header"), homepage.indexOf("</header>"));
    expect(header).toContain('href="/login"');
    expect(header).toContain("prominent");
    expect(header).not.toContain('href="/signup"');
    const band = homepage.slice(homepage.indexOf('className="cta-band"'), homepage.indexOf("<footer"));
    expect(band).toContain('href="/signup"');
    expect(band).toContain("dict.nav.signup");
    expect(ro.nav.signup).toBe("Creează cont");
    expect(en.nav.signup).toBe("Create account");
  });

  it("shows the website widget and all five platforms in the hero diagram", () => {
    const hero = readFileSync(path.join(process.cwd(), "src/components/network-hero.tsx"), "utf8");
    for (const name of PLATFORMS) expect(hero).toContain(`"${name}"`);
    expect(hero).toContain("labels.widget");
    expect(hero).not.toContain("TikTok, Facebook, and Instagram");
  });

  it("defaults the document language to English until a locale cookie is set", async () => {
    const { localeFromCookie } = await import("@/i18n/locale");
    const layout = readFileSync(path.join(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(localeFromCookie(undefined)).toBe("en");
    expect(localeFromCookie("ro")).toBe("ro");
    expect(localeFromCookie("en")).toBe("en");
    expect(layout).toContain("lang={locale}");
    expect(layout).toContain("getLocale()");
    expect(ro.meta.description).toMatch(/Platformă de marketing AI/);
    expect(en.meta.description).toMatch(/AI marketing platform/);
  });
});
