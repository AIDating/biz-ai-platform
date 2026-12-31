import { Suspense } from "react";
import { DeleteAccountSection } from "@/components/dashboard/delete-account-section";
import { Badge } from "@/components/ui/badge";
import { getDictionary, getLocale } from "@/i18n";
import type { Dictionary } from "@/i18n/ro";
import { canSelfDeleteAccount, isProtectedDemoAccount } from "@/lib/account-deletion";
import { requireUser } from "@/lib/auth";
import { formatGbp, normalizePlan } from "@/lib/billing";
import { loadBillingHub } from "@/lib/billing-hub";

export const instant = false;

export default function BillingPage() {
  return (
    <Suspense fallback={<p className="text-sm">…</p>}>
      <BillingHub />
    </Suspense>
  );
}

async function BillingHub() {
  const user = await requireUser();
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const data = await loadBillingHub(user.tenantId);
  const copy = dict.billingHub;
  const planName =
    normalizePlan(data.plan) === "premium" ? dict.admin.planPremium : dict.admin.planBusiness;
  const statusLabel =
    data.status === "active"
      ? dict.dash.statusActive
      : data.status === "suspended"
        ? dict.dash.statusSuspended
        : dict.dash.statusTrial;

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-[#e10600] uppercase">{copy.kicker}</p>
        <h1 className="mt-2 font-display text-4xl">{copy.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{copy.subtitle}</p>
      </div>

      <section className="cc-glass rounded-2xl border-t-2 border-t-[#E10600] p-5">
        <h2 className="font-display text-2xl">{copy.planTitle}</h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <Fact label={copy.businessName} value={data.tenantName || user.tenantName} />
          <Fact label={dict.dash.planLabel} value={planName} />
          <Fact label={copy.status} value={statusLabel} />
          <Fact
            label={copy.monthlyPrice}
            value={formatMoney(data.catalogPricePence, data.currency)}
          />
          {data.storedPricePence !== data.catalogPricePence ? (
            <Fact
              label={copy.storedPrice}
              value={formatMoney(data.storedPricePence, data.currency)}
            />
          ) : null}
          <Fact
            label={copy.period}
            value={
              data.latestPeriod
                ? `${formatBillingDay(data.latestPeriod.start, data.timezone, locale)} – ${formatBillingDay(data.latestPeriod.end, data.timezone, locale)}`
                : copy.periodMissing
            }
          />
        </dl>
        <p className="mt-4 text-sm text-muted-foreground">{copy.readOnly}</p>
      </section>

      <section className="cc-glass min-w-0 rounded-2xl p-5">
        <h2 className="font-display text-2xl">{copy.invoicesTitle}</h2>
        {data.payments.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{copy.invoicesEmpty}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {data.payments.map((payment) => (
              <li key={payment.id} className="rounded-xl border border-white/10 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium break-all">{payment.invoiceRef}</p>
                  <PaymentBadge status={payment.status} dict={dict} />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {formatMoney(payment.amountPence, payment.currency)}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatBillingDay(payment.periodStart, data.timezone, locale)} –{" "}
                  {formatBillingDay(payment.periodEnd, data.timezone, locale)}
                </p>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-sm text-muted-foreground">{copy.invoicesNote}</p>
      </section>

      {user.role === "owner" && user.tenantId && isProtectedDemoAccount(user.email) ? (
        <section className="cc-glass min-w-0 rounded-2xl border-t-2 border-t-[#E10600] p-5">
          <p className="text-[11px] font-semibold tracking-[0.18em] text-[#e10600] uppercase">{copy.dangerKicker}</p>
          <h2 className="mt-2 font-display text-2xl break-words">{copy.dangerTitle}</h2>
          <p className="mt-4 break-words text-sm text-muted-foreground">{copy.dangerDemoProtected}</p>
        </section>
      ) : canSelfDeleteAccount(user) ? (
        <DeleteAccountSection
          copy={{
            kicker: copy.dangerKicker,
            title: copy.dangerTitle,
            anytime: copy.dangerAnytime,
            billingStopped: copy.dangerBillingStopped,
            dataDeleted: copy.dangerDataDeleted,
            trigger: copy.dangerTrigger,
            password: copy.dangerPassword,
            confirmCheckbox: copy.dangerConfirmCheckbox,
            cancel: copy.dangerCancel,
            confirm: copy.dangerConfirm,
            working: copy.dangerWorking,
            invalidPassword: copy.dangerInvalidPassword,
            billingFailed: copy.dangerBillingFailed,
            failed: copy.dangerFailed,
            rateLimited: copy.dangerRateLimited,
            demoProtected: copy.dangerDemoProtected,
          }}
        />
      ) : null}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold tracking-[0.14em] text-[#9aa8c2] uppercase">{label}</dt>
      <dd className="mt-1 break-words text-sm text-white">{value}</dd>
    </div>
  );
}

function PaymentBadge({ status, dict }: { status: string; dict: Dictionary }) {
  if (status === "succeeded") return <Badge tone="good">{dict.admin.paymentSucceeded}</Badge>;
  if (status === "failed") return <Badge tone="bad">{dict.admin.paymentFailed}</Badge>;
  if (status === "due") return <Badge tone="warn">{dict.admin.paymentDue}</Badge>;
  return <Badge>{status}</Badge>;
}

function formatMoney(pence: number, currency: string) {
  return currency === "GBP" ? formatGbp(pence) : `${formatGbp(pence)} ${currency}`;
}

function formatBillingDay(date: Date, timeZone: string, locale: "ro" | "en") {
  return new Intl.DateTimeFormat(locale === "ro" ? "ro-RO" : "en-GB", {
    timeZone,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}
