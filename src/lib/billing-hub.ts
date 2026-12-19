import "server-only";
import { normalizePlan, priceForPlan } from "@/lib/billing";
import { basePrisma } from "@/lib/db";

export type BillingPaymentRow = {
  id: string;
  tenantId: string;
  plan: string;
  amountPence: number;
  currency: string;
  status: string;
  periodStart: Date;
  periodEnd: Date;
  invoiceRef: string;
  createdAt: Date;
};

export type BillingHubSnapshot = {
  tenantName: string;
  plan: string;
  status: string;
  catalogPricePence: number;
  storedPricePence: number;
  currency: string;
  timezone: string;
  payments: BillingPaymentRow[];
  latestPeriod: { start: Date; end: Date } | null;
};

/** Keep only this tenant's payment rows. SubscriptionPayment is not tenantDb-guarded. */
export function paymentsForTenant<T extends { tenantId: string }>(rows: readonly T[], tenantId: string): T[] {
  if (!tenantId) return [];
  return rows.filter((row) => row.tenantId === tenantId);
}

export async function loadBillingHub(tenantId: string): Promise<BillingHubSnapshot> {
  const [tenant, agent, payments] = await Promise.all([
    basePrisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        name: true,
        subscriptionPlan: true,
        subscriptionStatus: true,
        monthlyPricePence: true,
        currency: true,
      },
    }),
    basePrisma.agentProfile.findFirst({
      where: { tenantId },
      select: { timezone: true },
    }),
    basePrisma.subscriptionPayment.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const scoped = paymentsForTenant(payments, tenantId);
  const latest = scoped[0] ?? null;
  const plan = normalizePlan(tenant?.subscriptionPlan);
  return {
    tenantName: tenant?.name ?? "",
    plan,
    status: tenant?.subscriptionStatus ?? "trial",
    catalogPricePence: priceForPlan(plan),
    storedPricePence: tenant?.monthlyPricePence ?? priceForPlan(plan),
    currency: tenant?.currency ?? "GBP",
    timezone: agent?.timezone ?? "Europe/Bucharest",
    payments: scoped,
    latestPeriod: latest ? { start: latest.periodStart, end: latest.periodEnd } : null,
  };
}
