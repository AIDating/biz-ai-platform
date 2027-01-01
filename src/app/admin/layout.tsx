import { Suspense } from "react";
import { logoutAction } from "@/app/dashboard/actions";
import { AdminHeaderOffset } from "@/components/admin/admin-header-offset";
import { LocaleSwitch } from "@/components/locale-switch";
import { RedLineSwooshLogo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { getDictionary, getLocale } from "@/i18n";
import { requirePlatformAdmin } from "@/lib/auth";

export const instant = false;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#05070d]" />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const user = await requirePlatformAdmin();
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);

  return (
    <div className="rl-admin-shell min-h-screen overflow-x-clip bg-[#05070d] text-[#f4f7fb]">
      <AdminHeaderOffset />
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#05070d]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <div className="flex items-start justify-between gap-3 sm:shrink-0">
            <div className="min-w-0">
              <RedLineSwooshLogo href="/admin" className="text-[1.2rem] sm:text-[1.45rem]" />
              <p className="mt-2 text-[11px] font-medium tracking-[0.18em] text-[#e10600] uppercase">
                {dict.admin.kicker}
              </p>
            </div>
            <div className="shrink-0 sm:hidden">
              <LocaleSwitch locale={locale} label={dict.localeLabel} prominent />
            </div>
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-3 sm:justify-end sm:gap-4">
            <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
              {dict.admin.signedIn} <span className="text-foreground">{user.email}</span>
            </p>
            <div className="hidden shrink-0 sm:block">
              <LocaleSwitch locale={locale} label={dict.localeLabel} prominent />
            </div>
            <form action={logoutAction} className="shrink-0">
              <Button type="submit" variant="outline" size="sm">
                {dict.nav.logout}
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
