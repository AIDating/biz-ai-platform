import type { Metadata } from "next";
import type { LucideIcon } from "lucide-react";
import { AppWindow, Bell, CalendarCheck, ChartColumn, Megaphone, MessagesSquare } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { LocaleSwitch } from "@/components/locale-switch";
import { Logo } from "@/components/logo";
import { NetworkHero } from "@/components/network-hero";
import { pricingFeatureIcon } from "@/components/pricing-feature-icons";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { getDictionary, getLocale } from "@/i18n";

const featureIcons: Record<string, LucideIcon> = {
  messages: MessagesSquare,
  calendar: CalendarCheck,
  widget: AppWindow,
  megaphone: Megaphone,
  chart: ChartColumn,
  bell: Bell,
};

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return {
    title: { absolute: dict.meta.title },
    description: dict.meta.description,
  };
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const [dict, locale, user] = await Promise.all([getDictionary(), getLocale(), getCurrentUser()]);
  return (
    <div className="landing-shell relative mx-auto flex min-h-screen max-w-6xl flex-col px-4">
      <header className="landing-rise flex items-center justify-between gap-3 py-5" style={{ animationDelay: "0ms" }}>
        <Logo />
        <div className="flex items-center gap-2">
          <LocaleSwitch locale={locale} label={dict.localeLabel} />
          {user ? (
            <Button asChild>
              <Link href="/dashboard">{dict.nav.dashboard}</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href="/login">{dict.nav.login}</Link>
              </Button>
              <Button asChild>
                <Link href="/signup">{dict.nav.signup}</Link>
              </Button>
            </>
          )}
        </div>
      </header>

      <main
        data-section="what"
        className="grid flex-1 items-center gap-12 py-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-16"
      >
        <div className="landing-rise" style={{ animationDelay: "80ms" }}>
          <span className="red-rule" />
          <p className="mt-6 text-[11px] font-medium uppercase tracking-[0.22em] text-[#E10600]">{dict.landing.eyebrow}</p>
          <h1 className="mt-4 max-w-xl text-4xl leading-[1.05] text-balance sm:text-5xl lg:text-[3.25rem]">
            {dict.landing.title}
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#111111]">{dict.landing.subtitle}</p>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">{dict.landing.detail}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/signup">{dict.landing.primary}</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/preview/pk_demo_saloniris">{dict.landing.secondary}</Link>
            </Button>
          </div>
        </div>

        <div className="landing-rise" style={{ animationDelay: "160ms" }}>
          <NetworkHero labels={dict.landing.network} />
        </div>
      </main>

      <section data-section="does" className="border-t py-20" aria-labelledby="does-heading">
        <span className="red-rule" />
        <h2 id="does-heading" className="mt-6 text-3xl">
          {dict.landing.featuresTitle}
        </h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {dict.landing.features.map((feature) => {
            const Icon = featureIcons[feature.icon];
            return (
              <article key={feature.icon} className="border border-[#ececec] bg-white p-6">
                {Icon ? <Icon className="h-5 w-5 text-[#E10600]" strokeWidth={1.75} aria-hidden /> : null}
                <h3 className="mt-4 text-lg leading-snug">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section data-section="how" className="border-t py-20" aria-labelledby="how-heading">
        <span className="red-rule" />
        <h2 id="how-heading" className="mt-6 text-3xl">
          {dict.landing.stepsTitle}
        </h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-3">
          {dict.landing.steps.map((step, index) => (
            <li key={step.title} className="border-t-2 border-[#E10600] pt-5">
              <span className="text-2xl font-medium tracking-tight text-[#E10600]">0{index + 1}</span>
              <h3 className="mt-3 text-xl">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="pricing" data-section="pricing" className="border-t py-20" aria-labelledby="pricing-heading">
        <span className="red-rule" />
        <h2 id="pricing-heading" className="mt-6 text-3xl">
          {dict.landing.pricingTitle}
        </h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">{dict.landing.pricingSubtitle}</p>
        <div className="mx-auto mt-10 grid max-w-5xl items-stretch gap-6 md:grid-cols-2">
          {dict.landing.pricing.map((plan) => (
            <article
              key={plan.name}
              className={`flex h-full flex-col border p-6 ${
                plan.featured ? "border-[#E10600] bg-[#fff8f7]" : "border-[#ececec] bg-white"
              }`}
            >
              <p className="text-[11px] font-medium tracking-[0.18em] text-[#E10600] uppercase">{plan.name}</p>
              <p className="mt-4 flex items-baseline gap-1">
                <span className="text-4xl font-medium tracking-tight">{plan.price}</span>
                <span className="text-sm text-muted-foreground">{plan.period}</span>
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{plan.blurb}</p>
              <ul className="mt-6 space-y-3 text-sm">
                {plan.features.map((feature) => {
                  const Icon = pricingFeatureIcon(feature.icon);
                  return (
                    <li
                      key={feature.label}
                      className={`flex items-start gap-2.5 ${
                        feature.badge ? "border-l-2 border-[#E10600] pl-2.5" : ""
                      }`}
                    >
                      {Icon ? <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#E10600]" aria-hidden /> : null}
                      <span className="min-w-0 leading-snug">
                        {feature.badge ? (
                          <span className="mb-1 inline-flex items-center border border-[#E10600]/40 bg-white px-1.5 py-0.5 text-[10px] font-medium tracking-[0.14em] text-[#E10600]">
                            {feature.badge}
                          </span>
                        ) : null}
                        <span className={feature.badge ? "mt-1 block" : undefined}>{feature.label}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-auto pt-8">
                <Button asChild className="w-full" variant={plan.featured ? "default" : "outline"}>
                  <Link href="/signup">{plan.cta}</Link>
                </Button>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-6 text-sm text-muted-foreground">{dict.landing.pricingNote}</p>
      </section>

      <footer className="mt-auto flex flex-col gap-3 border-t py-6 text-sm text-muted-foreground sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-medium text-foreground">{dict.landing.demoTitle}</p>
          <p>{dict.landing.demoBody}</p>
          <p className="mt-1">{dict.landing.salon}</p>
          <p>{dict.landing.garage}</p>
          <p>
            <span className="font-medium text-foreground">{dict.landing.clinicName}</span>
            {" — "}
            {dict.landing.clinicEmail}
            {" — "}
            {dict.landing.clinicPassword}
          </p>
          <p>{dict.landing.admin}</p>
        </div>
        <p>© 2026 REDLINE</p>
      </footer>
    </div>
  );
}
