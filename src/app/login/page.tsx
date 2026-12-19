import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth-forms";
import { LocaleSwitch } from "@/components/locale-switch";
import { Logo } from "@/components/logo";
import { getDictionary, getLocale } from "@/i18n";

export const instant = false;

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ accountDeleted?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <Login searchParams={searchParams} />
    </Suspense>
  );
}

async function Login({
  searchParams,
}: {
  searchParams: Promise<{ accountDeleted?: string | string[] }>;
}) {
  const [dict, locale, params] = await Promise.all([getDictionary(), getLocale(), searchParams]);
  const accountDeleted = params.accountDeleted === "1";
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col px-4 py-8">
      <div className="mb-8 flex items-center justify-between">
        <Logo />
        <LocaleSwitch locale={locale} label={dict.localeLabel} />
      </div>
      {accountDeleted ? (
        <div className="mb-4 border border-[#ececec] border-l-2 border-l-[#e10600] bg-white px-4 py-3 text-sm">
          <p className="font-medium">{dict.auth.accountDeletedTitle}</p>
          <p className="mt-1 text-muted-foreground">{dict.auth.accountDeletedBody}</p>
        </div>
      ) : null}
      <div className="border border-[#ececec] border-t-2 border-t-[#e10600] bg-white p-6">
        <h1 className="text-4xl">{dict.auth.loginTitle}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{dict.auth.loginSubtitle}</p>
        <div className="mt-6">
          <LoginForm dict={dict} />
        </div>
        <p className="mt-4 text-sm">
          {dict.auth.noAccount}{" "}
          <Link href="/signup" className="font-medium underline">
            {dict.nav.signup}
          </Link>
        </p>
      </div>
      <div className="mt-4 border border-[#ececec] border-l-2 border-l-[#e10600] px-4 py-3 text-sm">
        <p className="font-medium">{dict.auth.demoTitle}</p>
        <ul className="mt-2 space-y-2 text-muted-foreground">
          <li>{dict.landing.salon}</li>
          <li>{dict.landing.garage}</li>
          <li>
            <span className="font-medium text-foreground">{dict.landing.clinicName}</span>
            <br />
            {dict.auth.email}: {dict.landing.clinicEmail}
            <br />
            {dict.auth.password}: {dict.landing.clinicPassword}
          </li>
          <li>{dict.landing.admin}</li>
        </ul>
      </div>
    </div>
  );
}
