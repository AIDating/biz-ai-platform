import Link from "next/link";
import type { Locale } from "@/i18n";
import type { ro } from "@/i18n/ro";
import type { HomepagePrice } from "@/lib/bnr";
import { LegalFooter } from "@/components/legal/legal-footer";
import { EarthGlobe } from "./earth-globe";
import { HomepageNav } from "./homepage-nav";

type Dict = typeof ro;

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

function PlanPrice({ price, period }: { price: HomepagePrice; period: string }) {
  return (
    <p className="rl-price">
      <span className="rl-price-main">{price.main}</span>
      <span className="rl-price-meta">
        {price.original ? <small className="rl-price-original">{price.original}</small> : null}
        <small>{period}</small>
      </span>
    </p>
  );
}

export function Homepage({
  dict,
  locale,
  loggedIn,
  prices,
}: {
  dict: Dict;
  locale: Locale;
  loggedIn: boolean;
  prices: { store: HomepagePrice; premium: HomepagePrice };
}) {
  const t = dict.homepage;
  const planHref = loggedIn ? "/dashboard" : "/signup";
  const heroHref = loggedIn ? "/dashboard" : "/signup";
  const heroLabel = loggedIn ? t.dashboard : t.heroCta;

  return (
    <div className="rl-home" id="top">
      <EarthGlobe label={t.globeLabel} />
      <HomepageNav copy={t} locale={locale} localeLabel={dict.localeLabel} loggedIn={loggedIn} />

      <main>
        <section className="rl-hero">
          <div className="rl-hero-copy">
            <p className="rl-eyebrow">
              <span className="rl-eyebrow-rule" aria-hidden="true" />
              {t.eyebrow}
            </p>
            <h1>
              <span className="rl-h1-line">{t.headlineLine1}</span>
              <span className="rl-h1-line">
                {t.headlineLine2Before} <span>{t.headlineAccent}</span>
              </span>
            </h1>
            <p className="rl-hero-lead">{t.heroLead}</p>
            <Link className="rl-btn rl-btn-red rl-btn-lg rl-hero-cta" href={heroHref}>
              {heroLabel}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
          </div>
        </section>

        <section className="rl-pricing" id="pricing" aria-label={t.pricingLabel}>
          <article className="rl-plan">
            <div className="rl-plan-head">
              <span className="rl-plan-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 19V10" />
                  <path d="M10 19V5" />
                  <path d="M16 19v-7" />
                  <path d="M3 19h18" />
                  <path d="m14 6 4-3 3 2" />
                </svg>
              </span>
              <div>
                <h2>{t.businessName}</h2>
                <p>{t.businessTag}</p>
              </div>
            </div>
            <PlanPrice price={prices.store} period={t.perMonth} />
            <ul>
              {t.businessFeatures.map((feature) => (
                <li key={feature}>
                  <CheckIcon />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Link className="rl-btn rl-btn-outline rl-btn-block" href={planHref}>
              {loggedIn ? t.dashboard : t.chooseBusiness}
            </Link>
          </article>

          <article className="rl-plan rl-plan-premium">
            <span className="rl-popular">{t.mostPopular}</span>
            <div className="rl-plan-head">
              <span className="rl-plan-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3 8 4 3 5-7 5 7 4-3-2 11H5L3 8z" />
                </svg>
              </span>
              <div>
                <h2>{t.premiumName}</h2>
                <p>{t.premiumTag}</p>
              </div>
            </div>
            <PlanPrice price={prices.premium} period={t.perMonth} />
            <ul>
              {t.premiumFeatures.map((feature) => (
                <li key={feature}>
                  <CheckIcon />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Link className="rl-btn rl-btn-red rl-btn-block" href={planHref}>
              {loggedIn ? t.dashboard : t.choosePremium}
            </Link>
          </article>
        </section>

        <section className="rl-features" id="features">
          <div className="rl-features-head">
            <p className="rl-eyebrow">
              <span className="rl-eyebrow-rule" aria-hidden="true" />
              {t.featuresKicker}
            </p>
            <h2>{t.featuresTitle}</h2>
          </div>
          <ul className="rl-feature-grid">
            {t.features.map((feature) => (
              <li key={feature.title} className="rl-feature-card">
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="rl-trust" aria-label={t.trustTrialTitle}>
          <div>
            <span className="rl-trust-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />
              </svg>
            </span>
            <p>
              <b>{t.trustTrialTitle}</b>
              <span>{t.trustTrialBody}</span>
            </p>
          </div>
          <div>
            <span className="rl-trust-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3 5 6.2v5.3c0 4.3 2.9 7.4 7 8.8 4.1-1.4 7-4.5 7-8.8V6.2z" />
                <path d="m8.8 12.2 2.2 2.2 4.4-4.6" />
              </svg>
            </span>
            <p>
              <b>{t.trustSecureTitle}</b>
              <span>{t.trustSecureBody}</span>
            </p>
          </div>
          <div>
            <span className="rl-trust-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 13a8 8 0 0 1 16 0" />
                <path d="M4 13v4a2 2 0 0 0 2 2h1v-6H6a2 2 0 0 0-2 2z" />
                <path d="M20 13v4a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2z" />
              </svg>
            </span>
            <p>
              <b>{t.trustSupportTitle}</b>
              <span>{t.trustSupportBody}</span>
            </p>
          </div>
        </section>
      </main>

      <footer className="rl-footer">
        <nav aria-label={t.footerNavLabel}>
          <a href="#top">{t.menuHome}</a>
          <a href="#pricing">{t.menuPricing}</a>
          <a href="#features">{t.menuFeatures}</a>
          {loggedIn ? <Link href="/dashboard">{t.dashboard}</Link> : <Link href="/login">{t.login}</Link>}
        </nav>
        <LegalFooter locale={locale} />
        <p>{t.copyright}</p>
      </footer>
    </div>
  );
}
