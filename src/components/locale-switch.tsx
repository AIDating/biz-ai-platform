import { setLocale } from "@/app/actions/locale";
import type { Locale } from "@/i18n";

export function LocaleSwitch({
  locale,
  label,
  prominent = false,
  compact = false,
}: {
  locale: Locale;
  label: string;
  /** Outlined header control. Text links stay the default everywhere else. */
  prominent?: boolean;
  /** Tighter gap for the dashboard mobile top bar. */
  compact?: boolean;
}) {
  const classFor = (code: Locale) =>
    prominent
      ? code === locale
        ? "is-current"
        : undefined
      : code === locale
        ? "border-b-2 border-[#e10600] pb-0.5 text-foreground"
        : "pb-0.5 text-muted-foreground";

  return (
    <div
      className={
        prominent
          ? "rl-locale-switch"
          : `flex items-center ${compact ? "gap-2" : "gap-4"} text-[11px] font-medium tracking-[0.16em]`
      }
      aria-label={label}
    >
      <form action={setLocale.bind(null, "en")}>
        <button type="submit" className={classFor("en")} aria-pressed={locale === "en"}>
          EN
        </button>
      </form>
      <form action={setLocale.bind(null, "ro")}>
        <button type="submit" className={classFor("ro")} aria-pressed={locale === "ro"}>
          RO
        </button>
      </form>
    </div>
  );
}
