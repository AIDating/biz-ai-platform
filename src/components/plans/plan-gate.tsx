import { PremiumServicesUpsell } from "@/components/plans/premium-services-upsell";
import { getDictionary } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { tenantHasPremiumServices } from "@/lib/plan-access";

/**
 * Server-side gate for Premium Services-only dashboard sections.
 * Business Store tenants get the upsell page instead of the section (not a 404).
 */
export async function PremiumServicesGate({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [dict, allowed] = await Promise.all([getDictionary(), tenantHasPremiumServices(user.tenantId)]);
  if (!allowed) return <PremiumServicesUpsell dict={dict} />;
  return <>{children}</>;
}
