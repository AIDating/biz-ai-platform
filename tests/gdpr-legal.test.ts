import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  cookiePolicy,
  dataProcessingAgreement,
  legalUi,
  privacyPolicy,
  termsOfService,
} from "@/i18n/legal-copy";
import { allowsNonEssentialCookies, parseCookieConsent } from "@/lib/cookie-consent";
import { LEGAL_ENTITY, LEGAL_PAGE_PATHS, LEGAL_SUBPROCESSORS } from "@/lib/legal";
import { signupSchema } from "@/lib/validators";

function read(rel: string) {
  return readFileSync(path.join(process.cwd(), rel), "utf8");
}

describe("GDPR legal pages and consent", () => {
  it("keeps company facts as placeholders", () => {
    expect(LEGAL_ENTITY).toEqual({
      companyName: "[COMPANY NAME]",
      companyAddress: "[COMPANY ADDRESS]",
      companyNumber: "[COMPANY NUMBER]",
      contactEmail: "[CONTACT EMAIL]",
    });
    for (const locale of ["en", "ro"] as const) {
      const blob = [
        privacyPolicy(locale).intro,
        termsOfService(locale).intro,
        dataProcessingAgreement(locale).intro,
        cookiePolicy(locale).sections.map((section) => section.paragraphs.join(" ")).join(" "),
      ].join(" ");
      expect(blob).toContain("[COMPANY NAME]");
      expect(blob).toContain("[CONTACT EMAIL]");
    }
  });

  it("publishes EN and RO privacy, terms, cookies, and DPA copy with a lawyer note", () => {
    expect(legalUi("en").lawyerNote.toLowerCase()).toContain("lawyer");
    expect(legalUi("ro").lawyerNote.toLowerCase()).toContain("avocat");
    expect(privacyPolicy("en").title).toBe("Privacy Policy");
    expect(privacyPolicy("ro").title).toBe("Politica de confidențialitate");
    expect(termsOfService("ro").title).toBe("Termeni și condiții");
    expect(cookiePolicy("en").title).toBe("Cookie Policy");
    expect(dataProcessingAgreement("en").title).toBe("Data Processing Agreement");
    expect(privacyPolicy("en").sections.some((section) => section.paragraphs.join(" ").includes("planned"))).toBe(
      true,
    );
    expect(privacyPolicy("ro").sections.some((section) => section.paragraphs.join(" ").includes("planificată"))).toBe(
      true,
    );
  });

  it("lists only third parties the current code can call", () => {
    expect(LEGAL_SUBPROCESSORS.map((row) => row.id)).toEqual([
      "vercel",
      "neon",
      "openai",
      "twilio",
      "elevenlabs",
      "meta",
      "google",
      "tiktok",
      "kling",
      "stripe",
    ]);
    const source = [
      read("src/lib/llm/openai.ts"),
      read("src/lib/notifications/providers/sms.ts"),
      read("src/lib/channels/elevenlabs.ts"),
      read("src/lib/channels/whatsapp.ts"),
      read("src/lib/kling-client.ts"),
      read("src/lib/account-deletion.ts"),
      read("src/lib/marketing-oauth.ts"),
    ].join("\n");
    expect(source).toContain("api.openai.com");
    expect(source).toContain("api.twilio.com");
    expect(source).toContain("api.elevenlabs.io");
    expect(source).toContain("graph.facebook.com");
    expect(source).toContain("klingai.com");
    expect(source).toContain("api.stripe.com");
    expect(source).toContain("oauth2.googleapis.com");
    expect(source).toContain("tiktok.com");
  });

  it("adds legal routes, footer links, and a consent banner", () => {
    for (const route of LEGAL_PAGE_PATHS) {
      expect(read(`src/app${route}/page.tsx`)).toContain("LegalDocumentPage");
    }
    expect(read("src/components/homepage/homepage.tsx")).toContain("LegalFooter");
    expect(read("src/components/auth-shell.tsx")).toContain("LegalFooter");
    expect(read("src/app/preview/[publicKey]/page.tsx")).toContain("LegalFooter");
    expect(read("src/app/not-found.tsx")).toContain("LegalFooter");
    expect(read("src/app/not-found.tsx")).toContain("rl-not-found");
    expect(read("src/app/globals.css")).toContain("z-index: 2147483001");
    expect(read("src/app/layout.tsx")).toContain("CookieBanner");
    expect(read("src/components/legal/cookie-banner.tsx")).toContain("allowsNonEssentialCookies");
    expect(read("src/components/legal/cookie-banner.tsx")).toContain("essential");
    expect(read("src/components/auth-forms.tsx")).toContain('name="acceptLegal"');
  });

  it("blocks non-essential cookies until the visitor accepts all", () => {
    expect(parseCookieConsent(undefined)).toBeNull();
    expect(allowsNonEssentialCookies(undefined)).toBe(false);
    expect(allowsNonEssentialCookies("essential")).toBe(false);
    expect(allowsNonEssentialCookies("all")).toBe(true);
  });

  it("requires Terms and Privacy acceptance at signup", () => {
    const base = {
      name: "Ana",
      email: "ana@example.com",
      password: "password123",
      businessName: "Salon Ana",
      businessType: "services" as const,
    };
    expect(signupSchema.safeParse(base).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, acceptLegal: false }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, acceptLegal: true }).success).toBe(true);
    expect(read("src/lib/auth.ts")).toContain("termsAcceptedAt");
    expect(read("src/lib/auth.ts")).toContain("privacyAcceptedAt");
    expect(read("prisma/migrations/20270102010000_signup_legal_acceptance/migration.sql")).toContain(
      'ADD COLUMN "termsAcceptedAt"',
    );
    expect(read("prisma/schema.prisma")).toContain("privacyAcceptedAt");
  });
});
