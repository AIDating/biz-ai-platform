import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/components/auth-forms";
import { getDictionary, getLocale } from "@/i18n";

export const instant = false;

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#05070d]" />}>
      <Login />
    </Suspense>
  );
}

async function Login() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <AuthShell locale={locale} localeLabel={dict.localeLabel}>
      <div className="rl-glass rounded-2xl border-t-2 border-t-[#e10600] p-6">
        <h1 className="text-4xl text-white">{dict.auth.loginTitle}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{dict.auth.loginSubtitle}</p>
        <div className="mt-6">
          <LoginForm dict={dict} />
        </div>
        <p className="mt-4 text-sm text-[#c5cddd]">
          {dict.auth.noAccount}{" "}
          <Link href="/signup" className="font-medium text-white underline">
            {dict.nav.signup}
          </Link>
        </p>
      </div>
      <div className="rl-glass mt-4 rounded-2xl border-l-2 border-l-[#e10600] px-4 py-3 text-sm">
        <p className="font-medium text-white">{dict.auth.demoTitle}</p>
        <ul className="mt-2 space-y-2 text-muted-foreground">
          <li>{dict.landing.salon}</li>
          <li>{dict.landing.garage}</li>
          <li>
            <span className="font-medium text-white">{dict.landing.clinicName}</span>
            <br />
            {dict.auth.email}: {dict.landing.clinicEmail}
            <br />
            {dict.auth.password}: {dict.landing.clinicPassword}
          </li>
          <li>{dict.landing.admin}</li>
        </ul>
      </div>
    </AuthShell>
  );
}
