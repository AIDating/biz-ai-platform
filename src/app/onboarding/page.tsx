import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { RedlineOnboarding } from "@/components/onboarding/redline-onboarding";
import { LocaleSwitch } from "@/components/locale-switch";
import { Logo } from "@/components/logo";
import { getDictionary, getLocale } from "@/i18n";
import { isPlatformAdmin } from "@/lib/admin-access";
import { requireUser } from "@/lib/auth";
import { loadOnboardingProgress, loadOnboardingSeed } from "@/lib/onboarding/load";
import { chooseResume } from "@/lib/onboarding/persistence";

export const instant = false;

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <OnboardingScreen />
    </Suspense>
  );
}

async function OnboardingScreen() {
  const user = await requireUser();
  if (!user.tenantId) {
    if (isPlatformAdmin(user)) redirect("/admin");
    redirect("/login");
  }
  const [dict, locale, saved, seed] = await Promise.all([
    getDictionary(),
    getLocale(),
    loadOnboardingProgress(user.tenantId),
    loadOnboardingSeed({ tenantId: user.tenantId, ownerName: user.name, email: user.email }),
  ]);
  const initial = chooseResume(saved, null, user.tenantId) ?? seed;
  if (!initial.sessionKey) initial.sessionKey = seed.sessionKey;
  if (!initial.correlationId) initial.correlationId = seed.correlationId;
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:43123";
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  const snippet = `<script src="${proto}://${host}/widget.js" data-key="${user.publicKey}" async></script>`;

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-8">
      <div className="mb-8 flex items-center justify-between gap-3">
        <Logo href="/dashboard" />
        <LocaleSwitch locale={locale} label={dict.localeLabel} />
      </div>
      <div className="mb-6">
        <h1 className="font-display text-4xl">{dict.onboarding.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{dict.onboarding.subtitle}</p>
        <p className="mt-3 text-sm">
          <Link href="/dashboard" className="underline">
            {dict.nav.dashboard}
          </Link>
        </p>
      </div>
      <RedlineOnboarding dict={dict} initial={initial} snippet={snippet} />
    </div>
  );
}
