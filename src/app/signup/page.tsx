import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { SignupForm } from "@/components/auth-forms";
import { getDictionary, getLocale } from "@/i18n";

export const instant = false;

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#05070d]" />}>
      <Signup />
    </Suspense>
  );
}

async function Signup() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <AuthShell locale={locale} localeLabel={dict.localeLabel}>
      <div className="rl-glass rounded-2xl border-t-2 border-t-[#E10600] p-6">
        <h1 className="text-4xl text-white">{dict.auth.signupTitle}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{dict.auth.signupSubtitle}</p>
        <div className="mt-6">
          <SignupForm dict={dict} locale={locale} />
        </div>
        <p className="mt-4 text-sm text-[#c5cddd]">
          {dict.auth.hasAccount}{" "}
          <Link href="/login" className="font-medium text-white underline">
            {dict.nav.login}
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
