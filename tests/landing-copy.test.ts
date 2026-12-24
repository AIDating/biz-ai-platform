import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";

const homepageFiles = [
  "src/app/page.tsx",
  "src/components/homepage/homepage.tsx",
  "src/components/homepage/homepage-nav.tsx",
  "src/components/homepage/earth-globe.tsx",
] as const;

function readHomepage() {
  return homepageFiles.map((file) => readFileSync(path.join(process.cwd(), file), "utf8")).join("\n");
}

describe("homepage copy", () => {
  it("keeps the two billed plans at £99 and £199 in the shared landing dictionary", () => {
    for (const dict of [ro, en]) {
      expect(dict.landing.pricing.map((plan) => plan.price)).toEqual(["£99", "£199"]);
    }
  });

  it("uses the approved Business and Premium homepage names, features, and trial wording", () => {
    expect(en.homepage.businessName).toBe("Business");
    expect(en.homepage.premiumName).toBe("Premium");
    expect(ro.homepage.businessName).toBe("Business");
    expect(ro.homepage.premiumName).toBe("Premium");
    expect(en.homepage.heroCta).toBe("Start 7-Day Free Trial");
    expect(ro.homepage.heroCta).toBe("Începe 7 zile gratuit");
    expect(en.homepage.heroLead).toBe(
      "Marketing, content creation and AI automation — built for any type of business. Choose the plan that fits your needs.",
    );
    expect(ro.homepage.heroLead).toBe(
      "Marketing, creare de conținut și automatizare AI — potrivit pentru orice tip de afacere. Alege planul potrivit nevoilor tale.",
    );
    expect(en.homepage.trustTrialTitle).toBe("7-Day Free Trial");
    expect(en.homepage.trustTrialBody).toBe("No credit card required");
    expect(ro.homepage.trustTrialTitle).toBe("7 zile gratuit");
    expect(ro.homepage.trustTrialBody).toBe("Fără card bancar");
    expect(en.homepage.businessFeatures).toEqual([
      "AI Studio (visual & video content creation)",
      "Marketing (ad account connections & campaigns)",
      "Analytics & performance reports",
      "Business dashboard",
    ]);
    expect(en.homepage.premiumFeatures).toEqual([
      "Everything included in Business",
      "AI phone calls (Twilio & ElevenLabs)",
      "WhatsApp automation",
      "Automated bookings & appointments",
      "Client website integration & booking capture",
      "Customers CRM, conversations & website widget",
    ]);
    expect(ro.homepage.businessFeatures).toEqual([
      "AI Studio (creare conținut vizual și video)",
      "Marketing (conturi de reclame și campanii)",
      "Analiză și rapoarte de performanță",
      "Panou business",
    ]);
    expect(ro.homepage.premiumFeatures).toEqual([
      "Tot ce include Business",
      "Apeluri telefonice AI (Twilio și ElevenLabs)",
      "Automatizare WhatsApp",
      "Programări și rezervări automate",
      "Interconectare cu website-ul clientului și preluare programări",
      "CRM Clienți, conversații și widget pe site",
    ]);
    expect(en.homepage.features.map((feature) => feature.title)).toEqual([
      "AI Calls (Twilio)",
      "WhatsApp automation",
      "AI Studio",
      "Advertising integrations",
      "Analytics",
    ]);
    expect(ro.homepage.features).toHaveLength(5);
    expect(en.homepage.chooseBusiness).toBe("Choose Business");
    expect(en.homepage.choosePremium).toBe("Choose Premium");
    expect(ro.homepage.chooseBusiness).toBe("Alege Business");
    expect(ro.homepage.choosePremium).toBe("Alege Premium");
  });

  it("does not use the mockup placeholder prices", () => {
    const text = JSON.stringify(en.homepage) + JSON.stringify(ro.homepage);
    expect(text).not.toMatch(/£1\.99|£200|1,99/);
    expect(JSON.stringify(en.landing.pricing) + JSON.stringify(ro.landing.pricing)).not.toMatch(/£1\.99|£200/);
  });

  it("keeps server-side homepage data loading and live plan prices", () => {
    const page = readFileSync(path.join(process.cwd(), "src/app/page.tsx"), "utf8");
    expect(page).toContain("getDictionary()");
    expect(page).toContain("getLocale()");
    expect(page).toContain("getCurrentUser()");
    expect(page).toContain("getBnrRonPerGbp()");
    expect(page).toContain("homepagePrice(99,");
    expect(page).toContain("homepagePrice(199,");
    expect(page).toContain("Homepage");
    const view = readFileSync(path.join(process.cwd(), "src/components/homepage/homepage.tsx"), "utf8");
    expect(view).toContain("prices.store");
    expect(view).toContain("prices.premium");
  });

  it("renders the redesigned homepage sections in order with real routes", () => {
    const homepage = readHomepage();
    const page = readFileSync(path.join(process.cwd(), "src/components/homepage/homepage.tsx"), "utf8");
    const order = ["<h1>", 'id="pricing"', 'id="features"', 'className="rl-trust"'].map((id) => page.indexOf(id));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(homepage).toContain('href="/login"');
    expect(homepage).toContain('href="/signup"');
    expect(homepage).toContain('href="/dashboard"');
    expect(homepage).toContain('href="#top"');
    expect(homepage).toContain('href="#pricing"');
    expect(homepage).toContain('href="#features"');
    expect(homepage).toContain("LocaleSwitch");
    expect(homepage).toContain("/earth-night.webp");
    expect(homepage).toContain("visibilitychange");
    expect(homepage).toContain("prefers-reduced-motion");
    expect(homepage).not.toContain('href="/about"');
    expect(homepage).not.toContain('href="/contact"');
    expect(homepage).not.toContain('href="#"');
    expect(homepage).not.toContain("£1.99");
    expect(homepage).not.toContain("£200");
  });

  it("keeps the compact language switch in the mobile header beside the menu button", () => {
    const nav = readFileSync(path.join(process.cwd(), "src/components/homepage/homepage-nav.tsx"), "utf8");
    const css = readFileSync(path.join(process.cwd(), "src/app/homepage.css"), "utf8");
    const header = nav.slice(nav.indexOf("<header"), nav.indexOf("</header>"));
    const drawer = nav.slice(nav.indexOf("rl-mobile-panel"));
    expect(header).toContain('className="rl-locale"');
    expect(header).toContain("LocaleSwitch");
    expect(header).toContain("rl-menu-btn");
    expect(nav.match(/<LocaleSwitch/g)).toHaveLength(1);
    expect(drawer).not.toContain("LocaleSwitch");
    expect(nav).not.toContain("rl-mobile-locale");
    expect(css).not.toContain(".rl-mobile-locale");
    expect(css).not.toMatch(/\.rl-header-actions \.rl-locale\s*\{\s*display:\s*none/);
    expect(css).toContain(".rl-header-actions .rl-locale");
  });

  it("draws the RedLine wordmark with a tapered red swoosh over RedL", () => {
    const nav = readFileSync(path.join(process.cwd(), "src/components/homepage/homepage-nav.tsx"), "utf8");
    const css = readFileSync(path.join(process.cwd(), "src/app/homepage.css"), "utf8");
    expect(nav).toContain('className="rl-logo-swoosh"');
    expect(nav).toContain('viewBox="0 0 120 18"');
    expect(nav).toContain('fill="#e10600"');
    expect(nav).not.toContain("rl-logo-arc");
    expect(css).toContain(".rl-logo-swoosh");
    expect(css).toContain("width: 66%");
    expect(css).toContain("letter-spacing: -0.03em");
    expect(css).toContain("color: #e10600");
    expect(css).toContain("color: #ffffff");
    expect(css).not.toContain(".rl-logo-arc");
  });

  it("rotates the Earth globe smoothly on desktop and mobile with twinkling stars and motion safeguards", async () => {
    const globe = readFileSync(path.join(process.cwd(), "src/components/homepage/earth-globe.tsx"), "utf8");
    const css = readFileSync(path.join(process.cwd(), "src/app/homepage.css"), "utf8");
    expect(globe).toContain("(Math.PI * 2) / 36000");
    expect(globe).not.toContain("(Math.PI * 2) / 180000");
    expect(globe).toContain("window.innerWidth < 760 ? 1280 : 2048");
    expect(globe).toContain("window.innerWidth < 760 ? 380 : 600");
    expect(globe).toContain("webgl2");
    expect(globe).toContain("webglcontextlost");
    expect(globe).toContain("baseLon");
    expect(globe).toContain("visibilitychange");
    expect(globe).toContain("pageshow");
    expect(globe).toContain("prefers-reduced-motion");
    expect(globe).toContain("rl-star");
    expect(css).toContain("@keyframes rl-star-twinkle");
    expect(css).toContain(".rl-star");

    const { buildSphere, renderGlobe } = await import("@/components/homepage/earth-globe");
    const size = 64;
    const sphere = buildSphere(size);
    expect(sphere.count).toBeGreaterThan(2500);

    // Textured 1024x512 lookup with distinct ocean blue + bright continent/city band
    const tex = new Uint8Array(1024 * 512 * 4);
    for (let y = 0; y < 512; y += 1) {
      for (let x = 0; x < 1024; x += 1) {
        const idx = (y * 1024 + x) * 4;
        const isBand = x > 420 && x < 540 && y > 180 && y < 320;
        tex[idx] = isBand ? 18 : 30;
        tex[idx + 1] = isBand ? 48 : 104;
        tex[idx + 2] = isBand ? 110 : 196;
        tex[idx + 3] = isBand && x % 6 === 0 && y % 6 === 0 ? 240 : 0;
      }
    }

    const frameA = { width: size, height: size, data: new Uint8ClampedArray(size * size * 4) } as ImageData;
    const frameB = { width: size, height: size, data: new Uint8ClampedArray(size * size * 4) } as ImageData;
    const mockCtx = { putImageData: () => {} } as unknown as CanvasRenderingContext2D;

    renderGlobe(mockCtx, frameA, tex, sphere, -0.45);
    renderGlobe(mockCtx, frameB, tex, sphere, -0.1);

    let changed = 0;
    for (let i = 0; i < frameA.data.length; i += 4) {
      const diff =
        Math.abs(frameA.data[i] - frameB.data[i]) +
        Math.abs(frameA.data[i + 1] - frameB.data[i + 1]) +
        Math.abs(frameA.data[i + 2] - frameB.data[i + 2]);
      if (diff > 10) changed += 1;
    }
    expect(changed).toBeGreaterThan(200);
  });

  it("defaults the document language to English until a locale cookie is set", async () => {
    const { localeFromCookie } = await import("@/i18n/locale");
    const layout = readFileSync(path.join(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(localeFromCookie(undefined)).toBe("en");
    expect(localeFromCookie("ro")).toBe("ro");
    expect(localeFromCookie("en")).toBe("en");
    expect(layout).toContain("lang={locale}");
    expect(layout).toContain("getLocale()");
  });
});
