import type { Metadata } from "next";
import { Suspense } from "react";
import { LegalDocumentPage } from "@/components/legal/legal-document-page";
import { getDictionary, getLocale } from "@/i18n";
import { privacyPolicy } from "@/i18n/legal-copy";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: privacyPolicy(locale).title };
}

export default function PrivacyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#05070d]" />}>
      <Privacy />
    </Suspense>
  );
}

async function Privacy() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <LegalDocumentPage
      locale={locale}
      localeLabel={dict.localeLabel}
      document={privacyPolicy(locale)}
    />
  );
}
