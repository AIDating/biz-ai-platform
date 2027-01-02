import { Suspense } from "react";
import { LegalFooter } from "@/components/legal/legal-footer";
import { PreviewLocaleSwitch } from "@/components/preview-locale-switch";
import { WidgetLoader } from "@/components/widget-loader";
import { dictionaryFor, getLocale, type Locale } from "@/i18n";
import { formatFxLine, formatServiceLine } from "@/lib/fx";
import { quoteServices } from "@/lib/fx-rate";
import { formatOpenings } from "@/lib/services";
import { tenantDb } from "@/lib/tenant-db";
import { findTenantByPublicKey } from "@/lib/tenants";
import "../preview.css";

export const instant = false;

export default function PreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicKey: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  return (
    <Suspense fallback={<div className="rl-preview min-h-screen" />}>
      <Preview params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Preview({
  params,
  searchParams,
}: {
  params: Promise<{ publicKey: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const [{ publicKey }, query, cookieLocale] = await Promise.all([params, searchParams, getLocale()]);
  const locale: Locale = query.lang === "en" || query.lang === "ro" ? query.lang : cookieLocale;
  const dict = dictionaryFor(locale);
  const tenant = await findTenantByPublicKey(publicKey);
  if (!tenant) {
    return (
      <div className="rl-preview">
        <p className="rl-preview-missing">{dict.preview.missing}</p>
      </div>
    );
  }
  const db = tenantDb(tenant.id);
  const agent = await db.agentProfile.findFirst();
  const openings = await db.availabilityRule.findMany();
  const quoted = await quoteServices(agent?.servicesJson ?? "[]", locale);
  const services = quoted.presented;

  return (
    <div className="rl-preview">
      <header className="rl-preview-header">
        <div className="rl-preview-header-inner">
          <div>
            <p className="rl-preview-kicker">{dict.preview.kicker}</p>
            <h1>{agent?.businessName ?? tenant.name}</h1>
          </div>
          <PreviewLocaleSwitch publicKey={publicKey} locale={locale} label={dict.localeLabel} />
        </div>
      </header>
      <main className="rl-preview-main">
        <div>
          <p className="rl-preview-lead">{agent?.description || dict.preview.intro}</p>
          <p className="rl-preview-note">{dict.preview.intro}</p>
          <h2>{dict.preview.services}</h2>
          {services.some((service) => service.price != null) ? (
            <p className="rl-preview-fx">{formatFxLine(quoted.quote, locale, dict.fx)}</p>
          ) : null}
          <ul className="rl-preview-services">
            {services.map((service) => {
              const line = formatServiceLine(service, locale, quoted.quote.ronPerGbp);
              return (
                <li key={service.name} className="rl-preview-card">
                  <p className="rl-preview-service-name">{service.name}</p>
                  {line ? <p className="rl-preview-service-meta">{line}</p> : null}
                </li>
              );
            })}
          </ul>
        </div>
        <aside className="rl-preview-card rl-preview-hours">
          <h2>{dict.preview.hours}</h2>
          <pre>{formatOpenings(openings, locale)}</pre>
        </aside>
      </main>
      <footer className="rl-preview-legal">
        <LegalFooter locale={locale} compact />
      </footer>
      <WidgetLoader publicKey={publicKey} locale={locale} theme="dark" />
    </div>
  );
}
