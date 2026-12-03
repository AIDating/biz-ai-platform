import { isPremiumServicesPath, normalizePlan } from "@/lib/billing";
import type { Dictionary } from "@/i18n/ro";

export type DashboardNavIcon =
  | "overview"
  | "customers"
  | "conversations"
  | "appointments"
  | "agent"
  | "widget"
  | "marketing"
  | "analytics"
  | "aiStudio"
  | "whatsapp"
  | "phoneAi";

export type DashboardNavItem = {
  href: string;
  label: string;
  icon: DashboardNavIcon;
  badge?: string;
};

/** All left sidebar entries, in display order. WhatsApp and Phone AI come after the earlier nine. */
export function allDashboardNavItems(dict: Dictionary): DashboardNavItem[] {
  return [
    { href: "/dashboard", label: dict.nav.overview, icon: "overview" },
    { href: "/dashboard/clienti", label: dict.nav.customers, icon: "customers" },
    { href: "/dashboard/conversatii", label: dict.nav.conversations, icon: "conversations" },
    { href: "/dashboard/programari", label: dict.nav.appointments, icon: "appointments" },
    { href: "/dashboard/agent", label: dict.nav.agent, icon: "agent" },
    { href: "/dashboard/widget", label: dict.nav.widget, icon: "widget" },
    {
      href: "/dashboard/marketing",
      label: dict.nav.marketing,
      icon: "marketing",
    },
    {
      href: "/dashboard/analytics",
      label: dict.nav.analytics,
      icon: "analytics",
    },
    {
      href: "/dashboard/ai-studio",
      label: dict.nav.aiStudio,
      icon: "aiStudio",
    },
    { href: "/dashboard/whatsapp", label: dict.nav.whatsapp, icon: "whatsapp" },
    { href: "/dashboard/phone-ai", label: dict.nav.phoneAi, icon: "phoneAi" },
  ];
}

/**
 * Sidebar entries for a tenant on the stored `plan`.
 * Business Store (and legacy Start): Prezentare, Agent, Marketing, Analitică, AI Studio.
 * Premium Services: all entries; Premium Services-only entries carry the Premium Services badge.
 */
export function buildDashboardNavItems(dict: Dictionary, plan: string): DashboardNavItem[] {
  const all = allDashboardNavItems(dict);
  if (normalizePlan(plan) === "premium") {
    return all.map((item) =>
      isPremiumServicesPath(item.href) ? { ...item, badge: dict.nav.premiumServices } : item,
    );
  }
  return all.filter((item) => !isPremiumServicesPath(item.href));
}
