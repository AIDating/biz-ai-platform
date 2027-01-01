import { cookies } from "next/headers";
import { en } from "@/i18n/en";
import { localeFromCookie, type Locale } from "@/i18n/locale";
import { ro, type Dictionary } from "@/i18n/ro";

export type { Locale } from "@/i18n/locale";

export async function getLocale(): Promise<Locale> {
  const jar = await cookies();
  return localeFromCookie(jar.get("locale")?.value);
}

export async function getDictionary(): Promise<Dictionary> {
  const locale = await getLocale();
  return locale === "en" ? en : ro;
}

export function dictionaryFor(locale: Locale): Dictionary {
  return locale === "en" ? en : ro;
}
