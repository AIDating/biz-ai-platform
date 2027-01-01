import { setPreviewLocale } from "@/app/actions/locale";
import type { Locale } from "@/i18n";

export function PreviewLocaleSwitch({
  publicKey,
  locale,
  label,
}: {
  publicKey: string;
  locale: Locale;
  label: string;
}) {
  return (
    <div className="rl-locale-switch" aria-label={label}>
      <form action={setPreviewLocale.bind(null, publicKey, "en")}>
        <button type="submit" className={locale === "en" ? "is-current" : undefined} aria-pressed={locale === "en"}>
          EN
        </button>
      </form>
      <form action={setPreviewLocale.bind(null, publicKey, "ro")}>
        <button type="submit" className={locale === "ro" ? "is-current" : undefined} aria-pressed={locale === "ro"}>
          RO
        </button>
      </form>
    </div>
  );
}
