import Link from "next/link";
import { Suspense } from "react";
import { OnboardingLogLive } from "@/components/admin/onboarding-log-live";
import { getDictionary } from "@/i18n";
import { requirePlatformAdmin } from "@/lib/auth";

export const instant = false;

export default function OnboardingLogsPage() {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <Logs />
    </Suspense>
  );
}

async function Logs() {
  await requirePlatformAdmin();
  const dict = await getDictionary();
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm">
          <Link href="/admin" className="text-[#c5cddd] underline">
            {dict.admin.title}
          </Link>
        </p>
        <h1 className="mt-2 text-4xl">{dict.admin.logs.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{dict.admin.logs.subtitle}</p>
      </div>
      <OnboardingLogLive copy={dict.admin.logs} />
    </div>
  );
}
