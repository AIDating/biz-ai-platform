import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import { PLAN_MONTHLY_PENCE, formatGbp } from "@/lib/billing";
import {
  PREMIUM_MONTHLY_PENCE,
  PREMIUM_TRIAL_DAYS,
  UPGRADE_PATH,
  UPGRADE_TARGET_PLAN,
  computeUpgradeSchedule,
  isOnlinePaymentEnabled,
  planShowsUpgradeButton,
} from "@/lib/upgrade-offer";

const originalStripeKey = process.env.STRIPE_SECRET_KEY;

afterEach(() => {
  if (originalStripeKey === undefined) delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = originalStripeKey;
});

describe("upgrade offer data", () => {
  it("locks the Premium trial and price so Stripe can be wired later", () => {
    expect(PREMIUM_TRIAL_DAYS).toBe(7);
    expect(UPGRADE_TARGET_PLAN).toBe("premium");
    expect(PREMIUM_MONTHLY_PENCE).toBe(19900);
    expect(PREMIUM_MONTHLY_PENCE).toBe(PLAN_MONTHLY_PENCE.premium);
    expect(UPGRADE_PATH).toBe("/dashboard/upgrade");
  });

  it("computes trial end and first invoice 7 days after the start", () => {
    const startedAt = new Date("2026-12-03T12:00:00.000Z");
    const schedule = computeUpgradeSchedule(startedAt);
    expect(schedule.startedAt.toISOString()).toBe("2026-12-03T12:00:00.000Z");
    expect(schedule.trialEndsAt.toISOString()).toBe("2026-12-10T12:00:00.000Z");
    expect(schedule.firstInvoiceAt.toISOString()).toBe("2026-12-10T12:00:00.000Z");
    expect(schedule.trialDays).toBe(7);
    expect(schedule.monthlyPence).toBe(19900);
    expect(schedule.targetPlan).toBe("premium");
    expect(schedule.firstInvoiceAt.getTime()).toBe(schedule.trialEndsAt.getTime());
  });

  it("does not mutate the date passed in", () => {
    const startedAt = new Date("2026-01-15T08:30:00.000Z");
    const original = startedAt.getTime();
    computeUpgradeSchedule(startedAt);
    expect(startedAt.getTime()).toBe(original);
  });
});

describe("online payment flag", () => {
  it("is off when STRIPE_SECRET_KEY is missing or blank, and on only when the name is set", () => {
    delete process.env.STRIPE_SECRET_KEY;
    expect(isOnlinePaymentEnabled()).toBe(false);
    process.env.STRIPE_SECRET_KEY = "   ";
    expect(isOnlinePaymentEnabled()).toBe(false);
    process.env.STRIPE_SECRET_KEY = "configured";
    expect(isOnlinePaymentEnabled()).toBe(true);
  });
});

describe("upgrade button visibility", () => {
  it("shows the upgrade entry for Business Store and legacy Start, and hides it for Premium Services", () => {
    expect(planShowsUpgradeButton("business")).toBe(true);
    expect(planShowsUpgradeButton("start")).toBe(true);
    expect(planShowsUpgradeButton("")).toBe(true);
    expect(planShowsUpgradeButton("premium")).toBe(false);
  });
});

describe("upgrade copy and entry points", () => {
  it("explains the 7-day free cancel and the £199 invoice in Romanian and English", () => {
    const days = String(PREMIUM_TRIAL_DAYS);
    const price = formatGbp(PREMIUM_MONTHLY_PENCE);
    for (const dict of [ro, en]) {
      expect(dict.upgrade.button.toLowerCase()).toContain("upgrade");
      expect(dict.upgrade.comingSoonBadge.length).toBeGreaterThan(0);
      expect(dict.upgrade.termsTrial).toContain("{days}");
      expect(dict.upgrade.termsInvoice).toContain("{price}");
      expect(dict.upgrade.termsCancel).toContain("Business Store");
      const trial = dict.upgrade.termsTrial.replaceAll("{days}", days);
      const invoice = dict.upgrade.termsInvoice.replaceAll("{days}", days).replaceAll("{price}", price);
      const cancel = dict.upgrade.termsCancel.replaceAll("{days}", days);
      expect(trial).toContain("7");
      expect(invoice).toContain("£199");
      expect(cancel).toMatch(/Business Store/);
    }
    expect(ro.upgrade.comingSoonBadge).toBe("În curând");
    expect(ro.upgrade.comingSoonBody).toMatch(/nu este activă încă/i);
    expect(en.upgrade.comingSoonBody).toMatch(/not active yet/i);
    expect(ro.ownerChat.premiumServicesRequired).toContain(UPGRADE_PATH);
    expect(en.ownerChat.premiumServicesRequired).toContain(UPGRADE_PATH);
    expect(ro.planGate.cta).toBe(ro.upgrade.button);
  });

  it("points the dashboard upsell and owner-chat upgrade links at /dashboard/upgrade, not /#pricing", () => {
    const upsell = readFileSync(
      path.join(process.cwd(), "src/components/plans/premium-services-upsell.tsx"),
      "utf8",
    );
    const tools = readFileSync(path.join(process.cwd(), "src/lib/owner-tools.ts"), "utf8");
    const prompt = readFileSync(path.join(process.cwd(), "src/lib/owner-prompt.ts"), "utf8");
    const layout = readFileSync(path.join(process.cwd(), "src/app/dashboard/layout.tsx"), "utf8");
    const page = readFileSync(path.join(process.cwd(), "src/app/dashboard/upgrade/page.tsx"), "utf8");
    expect(upsell).toContain("UPGRADE_PATH");
    expect(upsell).not.toContain("/#pricing");
    expect(tools).toContain("UPGRADE_PATH");
    expect(tools).not.toContain("/#pricing");
    expect(prompt).toContain("/dashboard/upgrade");
    expect(prompt).not.toContain("/#pricing");
    expect(layout).toContain("planShowsUpgradeButton");
    expect(layout).toContain("UPGRADE_PATH");
    expect(page).not.toMatch(/applyBusinessSubscription|subscriptionPlan:/);
    expect(page).toContain("comingSoonBody");
    expect(page).toContain("disabled");
  });
});
