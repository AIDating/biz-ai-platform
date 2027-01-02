import Link from "next/link";
import { CookieSettingsButton } from "@/components/legal/cookie-settings-button";
import type { Locale } from "@/i18n";
import { legalUi } from "@/i18n/legal-copy";
import { LEGAL_PATHS } from "@/lib/legal";

export function LegalFooter({
  locale,
  compact = false,
}: {
  locale: Locale;
  compact?: boolean;
}) {
  const copy = legalUi(locale);
  return (
    <nav className={compact ? "rl-legal-footer rl-legal-footer-compact" : "rl-legal-footer"} aria-label={copy.footerNavLabel}>
      <Link href={LEGAL_PATHS.privacy}>{copy.privacy}</Link>
      <Link href={LEGAL_PATHS.terms}>{copy.terms}</Link>
      <Link href={LEGAL_PATHS.cookies}>{copy.cookies}</Link>
      <Link href={LEGAL_PATHS.dpa}>{copy.dpa}</Link>
      <CookieSettingsButton label={copy.cookieSettings} />
    </nav>
  );
}
