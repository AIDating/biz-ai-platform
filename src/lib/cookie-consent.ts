export const COOKIE_CONSENT_COOKIE = "redline_cookie_consent";
export const COOKIE_CONSENT_MAX_AGE = 60 * 60 * 24 * 365;
export const COOKIE_SETTINGS_EVENT = "redline:cookie-settings";
export const COOKIE_CONSENT_CHANGED_EVENT = "redline:cookie-consent-changed";

export type CookieConsentValue = "essential" | "all";

export function parseCookieConsent(value: string | undefined | null): CookieConsentValue | null {
  if (value === "essential" || value === "all") return value;
  return null;
}

/** Non-essential cookies and analytics may run only after an explicit "all" choice. */
export function allowsNonEssentialCookies(value: string | undefined | null): boolean {
  return parseCookieConsent(value) === "all";
}

export function readCookieConsentFromDocument(): CookieConsentValue | null {
  if (typeof document === "undefined") return null;
  const parts = document.cookie.split(";").map((part) => part.trim());
  const row = parts.find((part) => part.startsWith(`${COOKIE_CONSENT_COOKIE}=`));
  if (!row) return null;
  return parseCookieConsent(decodeURIComponent(row.slice(COOKIE_CONSENT_COOKIE.length + 1)));
}

export function writeCookieConsent(value: CookieConsentValue) {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${COOKIE_CONSENT_COOKIE}=${value}; Path=/; Max-Age=${COOKIE_CONSENT_MAX_AGE}; SameSite=Lax${secure}`;
  window.dispatchEvent(new Event(COOKIE_CONSENT_CHANGED_EVENT));
}

export function subscribeCookieConsent(onStoreChange: () => void) {
  window.addEventListener(COOKIE_CONSENT_CHANGED_EVENT, onStoreChange);
  window.addEventListener(COOKIE_SETTINGS_EVENT, onStoreChange);
  return () => {
    window.removeEventListener(COOKIE_CONSENT_CHANGED_EVENT, onStoreChange);
    window.removeEventListener(COOKIE_SETTINGS_EVENT, onStoreChange);
  };
}

export function openCookieSettings() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(COOKIE_SETTINGS_EVENT));
}
