"use client";

import Link from "next/link";
import { useEffect, useId, useState, type MouseEvent } from "react";
import { LocaleSwitch } from "@/components/locale-switch";
import type { Locale } from "@/i18n";
import type { HomepageCopy } from "@/i18n/homepage-copy";

const DESKTOP_NAV = "(min-width: 861px)";

function unlockPageScroll() {
  document.documentElement.classList.remove("rl-menu-open");
}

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

  const close = () => {
    unlockPageScroll();
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    document.documentElement.classList.add("rl-menu-open");
    return () => {
      document.removeEventListener("keydown", onKey);
      unlockPageScroll();
    };
  }, [open]);

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_NAV);
    const onChange = () => {
      if (media.matches) close();
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const onSectionClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const href = event.currentTarget.getAttribute("href");
    close();
    if (!href?.startsWith("#")) return;
    const target = document.getElementById(href.slice(1));
    if (!target) return;
    event.preventDefault();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      history.pushState(null, "", href);
    });
  };

  return (
    <header className="rl-header">
      <div className="rl-header-inner">
        <Link className="rl-logo" href="/" aria-label="RedLine" onClick={close}>
          <svg className="rl-logo-swoosh" viewBox="0 0 120 18" aria-hidden="true">
            <path
              d="M 2 14 C 34 2, 74 1, 114 9 L 111 13 C 73 5.5, 36 5.5, 4 15 Z"
              fill="#e10600"
            />
          </svg>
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
          <a href="#top" onClick={onSectionClick}>
            {copy.menuHome}
          </a>
          <a href="#pricing" onClick={onSectionClick}>
            {copy.menuPricing}
          </a>
          <a href="#features" onClick={onSectionClick}>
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
      </div>
    </header>
  );
}
