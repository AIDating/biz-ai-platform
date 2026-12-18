"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { LocaleSwitch } from "@/components/locale-switch";
import type { Locale } from "@/i18n";
import type { HomepageCopy } from "@/i18n/homepage-copy";

export function HomepageNav({
  copy,
  locale,
  localeLabel,
  loggedIn,
}: {
  copy: HomepageCopy;
  locale: Locale;
  localeLabel: string;
  loggedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const trialHref = loggedIn ? "/dashboard" : "/signup";
  const trialLabel = loggedIn ? copy.dashboard : copy.startTrialNav;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.documentElement.classList.add("rl-menu-open");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("rl-menu-open");
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <header className="rl-header">
      <div className="rl-header-inner">
        <Link className="rl-logo" href="/" aria-label="RedLine" onClick={close}>
          <span className="rl-logo-arc" aria-hidden="true" />
          <span className="rl-logo-red">Red</span>
          <span className="rl-logo-line">Line</span>
        </Link>

        <nav className="rl-nav" aria-label={copy.navLabel}>
          <a href="#top">{copy.menuHome}</a>
          <a href="#pricing">{copy.menuPricing}</a>
          <a href="#features">{copy.menuFeatures}</a>
        </nav>

        <div className="rl-header-actions">
          <div className="rl-locale">
            <LocaleSwitch locale={locale} label={localeLabel} prominent />
          </div>
          {loggedIn ? null : (
            <Link className="rl-btn rl-btn-ghost rl-login" href="/login">
              {copy.login}
            </Link>
          )}
          <Link className="rl-btn rl-btn-red rl-header-cta" href={trialHref}>
            {trialLabel}
          </Link>
          <button
            type="button"
            className="rl-menu-btn"
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={open ? copy.closeMenu : copy.openMenu}
            onClick={() => setOpen((value) => !value)}
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className={`rl-mobile-panel${open ? " is-open" : ""}`} id={menuId} hidden={!open}>
        <nav aria-label={copy.navLabel}>
          <a href="#top" onClick={close}>
            {copy.menuHome}
          </a>
          <a href="#pricing" onClick={close}>
            {copy.menuPricing}
          </a>
          <a href="#features" onClick={close}>
            {copy.menuFeatures}
          </a>
          {loggedIn ? (
            <Link href="/dashboard" onClick={close}>
              {copy.dashboard}
            </Link>
          ) : (
            <>
              <Link href="/login" onClick={close}>
                {copy.login}
              </Link>
              <Link className="rl-mobile-cta" href="/signup" onClick={close}>
                {copy.startTrialNav}
              </Link>
            </>
          )}
        </nav>
        <div className="rl-mobile-locale">
          <LocaleSwitch locale={locale} label={localeLabel} prominent />
        </div>
      </div>
    </header>
  );
}
