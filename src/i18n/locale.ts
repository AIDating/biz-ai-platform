export type Locale = "ro" | "en";

/** English until the visitor chooses Romanian. A saved cookie wins. */
export function localeFromCookie(value: string | undefined | null): Locale {
  if (value === "ro" || value === "en") return value;
  return "en";
}
