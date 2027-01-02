"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/i18n";
import { legalUi } from "@/i18n/legal-copy";
import {
  COOKIE_SETTINGS_EVENT,
  allowsNonEssentialCookies,
  readCookieConsentFromDocument,
  subscribeCookieConsent,
  writeCookieConsent,
  type CookieConsentValue,
} from "@/lib/cookie-consent";
import { LEGAL_PATHS } from "@/lib/legal";

function consentSnapshot() {
  return readCookieConsentFromDocument() ?? "unset";
}

function serverConsentSnapshot() {
  return "ssr";
}

export function CookieBanner({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const copy = legalUi(locale);
  const consent = useSyncExternalStore(subscribeCookieConsent, consentSnapshot, serverConsentSnapshot);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const onOpen = () => setSettingsOpen(true);
    window.addEventListener(COOKIE_SETTINGS_EVENT, onOpen);
    return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (consent === "ssr") return;
    document.documentElement.dataset.redlineAnalytics = allowsNonEssentialCookies(
      consent === "unset" ? null : consent,
    )
      ? "on"
      : "off";
  }, [consent]);

  if (pathname?.startsWith("/embed/")) return null;
  if (consent === "ssr") return null;
  if (consent !== "unset" && !settingsOpen) return null;

  function choose(value: CookieConsentValue) {
    writeCookieConsent(value);
    setSettingsOpen(false);
  }

  return (
    <div className="rl-cookie-banner" role="dialog" aria-labelledby="rl-cookie-banner-title" aria-describedby="rl-cookie-banner-body">
      <div className="rl-cookie-banner-card">
        <p id="rl-cookie-banner-title" className="rl-cookie-banner-title">
          {copy.bannerTitle}
        </p>
        <p id="rl-cookie-banner-body" className="rl-cookie-banner-body">
          {copy.bannerBody}{" "}
          <Link href={LEGAL_PATHS.cookies}>{copy.cookiePolicyLink}</Link>
        </p>
        <div className="rl-cookie-banner-actions">
          <button type="button" className="rl-cookie-btn rl-cookie-btn-ghost" onClick={() => choose("essential")}>
            {copy.essentialOnly}
          </button>
          <button type="button" className="rl-cookie-btn rl-cookie-btn-red" onClick={() => choose("all")}>
            {copy.acceptAll}
          </button>
        </div>
      </div>
    </div>
  );
}
