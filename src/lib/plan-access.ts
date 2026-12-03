import "server-only";
import { hasPremiumPlan, normalizePlan, type PlanId } from "@/lib/billing";
import { basePrisma } from "@/lib/db";

/** Current plan of a tenant, normalised (legacy `start` → `business`). */
export async function getTenantPlan(tenantId: string): Promise<PlanId> {
  if (!tenantId) return "business";
  const tenant = await basePrisma.tenant.findUnique({
    where: { id: tenantId },
    select: { subscriptionPlan: true },
  });
  return normalizePlan(tenant?.subscriptionPlan);
}

/** True when the tenant is on RedLine Premium Services. */
export async function tenantHasPremiumServices(tenantId: string): Promise<boolean> {
  return hasPremiumPlan(await getTenantPlan(tenantId));
}
