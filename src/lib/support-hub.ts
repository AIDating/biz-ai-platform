import "server-only";
import { hasPremiumPlan, normalizePlan } from "@/lib/billing";
import { basePrisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";

export type SupportGuide = {
  href: string;
  key:
    | "overview"
    | "agent"
    | "aiStudio"
    | "marketing"
    | "analytics"
    | "phone"
    | "whatsapp"
    | "bookings"
    | "crm"
    | "conversations"
    | "widget"
    | "integrations"
    | "billing"
    | "onboarding";
  premiumOnly: boolean;
};

export const SUPPORT_GUIDES: SupportGuide[] = [
  { href: "/dashboard", key: "overview", premiumOnly: false },
  { href: "/dashboard/agent", key: "agent", premiumOnly: false },
  { href: "/dashboard/ai-studio", key: "aiStudio", premiumOnly: false },
  { href: "/dashboard/marketing", key: "marketing", premiumOnly: false },
  { href: "/dashboard/analytics", key: "analytics", premiumOnly: false },
  { href: "/dashboard/phone-ai", key: "phone", premiumOnly: true },
  { href: "/dashboard/whatsapp", key: "whatsapp", premiumOnly: true },
  { href: "/dashboard/programari", key: "bookings", premiumOnly: true },
  { href: "/dashboard/clienti", key: "crm", premiumOnly: true },
  { href: "/dashboard/conversatii", key: "conversations", premiumOnly: true },
  { href: "/dashboard/widget", key: "widget", premiumOnly: true },
  { href: "/dashboard/integrations", key: "integrations", premiumOnly: false },
  { href: "/dashboard/billing", key: "billing", premiumOnly: false },
  { href: "/onboarding", key: "onboarding", premiumOnly: false },
];

export async function loadSupportHub(tenantId: string) {
  const db = tenantDb(tenantId);
  const [tenant, agent] = await Promise.all([
    basePrisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true, subscriptionPlan: true, subscriptionStatus: true },
    }),
    db.agentProfile.findFirst({ select: { enabled: true, businessName: true } }),
  ]);
  const plan = normalizePlan(tenant?.subscriptionPlan);
  return {
    tenantName: tenant?.name || agent?.businessName || "",
    plan,
    premium: hasPremiumPlan(plan),
    status: tenant?.subscriptionStatus ?? "trial",
    agentEnabled: Boolean(agent?.enabled),
    guides: SUPPORT_GUIDES,
  };
}
