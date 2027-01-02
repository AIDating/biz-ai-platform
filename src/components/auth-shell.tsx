import { LegalFooter } from "@/components/legal/legal-footer";
import { LocaleSwitch } from "@/components/locale-switch";
import { RedLineSwooshLogo } from "@/components/logo";
import type { Locale } from "@/i18n";

export function AuthShell({
  locale,
  localeLabel,
  logoHref = "/",
  wide = false,
  children,
}: {
  locale: Locale;
  localeLabel: string;
  logoHref?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="rl-auth-shell min-h-screen overflow-x-clip bg-[#05070d] text-[#f4f7fb]">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#05070d]/80 backdrop-blur-xl">
        <div
          className={`mx-auto flex min-h-16 items-center justify-between gap-3 px-4 ${wide ? "max-w-5xl" : "max-w-md"}`}
        >
          <RedLineSwooshLogo href={logoHref} className="min-w-0 shrink text-[1.2rem] sm:text-[1.45rem]" />
          <LocaleSwitch locale={locale} label={localeLabel} prominent />
        </div>
      </header>
      <div className={`mx-auto flex w-full flex-col px-4 py-8 ${wide ? "max-w-5xl" : "max-w-md"}`}>{children}</div>
      <div className={`mx-auto w-full px-4 pb-10 ${wide ? "max-w-5xl" : "max-w-md"}`}>
        <LegalFooter locale={locale} compact />
      </div>
    </div>
  );
}
