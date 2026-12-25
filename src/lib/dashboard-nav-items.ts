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
  | "phoneAi"
  | "notifications"
  | "integrations"
  | "billing"
  | "support";

export type DashboardNavGroup = "core" | "premium" | "account";

export type DashboardNavItem = {
  href: string;
  label: string;
  icon: DashboardNavIcon;
  group: DashboardNavGroup;
  badge?: string;
  locked?: boolean;
};

/** All left sidebar entries, in the approved Command Center order. */
export function allDashboardNavItems(dict: Dictionary): DashboardNavItem[] {
  return [
    { href: "/dashboard", label: dict.nav.overview, icon: "overview", group: "core" },
    { href: "/dashboard/agent", label: dict.nav.agent, icon: "agent", group: "core" },
    { href: "/dashboard/ai-studio", label: dict.nav.aiStudio, icon: "aiStudio", group: "core" },
    { href: "/dashboard/marketing", label: dict.nav.marketing, icon: "marketing", group: "core" },
    { href: "/dashboard/analytics", label: dict.nav.analytics, icon: "analytics", group: "core" },
    { href: "/dashboard/phone-ai", label: dict.nav.phoneAi, icon: "phoneAi", group: "premium" },
    { href: "/dashboard/whatsapp", label: dict.nav.whatsapp, icon: "whatsapp", group: "premium" },
    { href: "/dashboard/notificari", label: dict.nav.notifications, icon: "notifications", group: "premium" },
    { href: "/dashboard/programari", label: dict.nav.appointments, icon: "appointments", group: "premium" },
    { href: "/dashboard/clienti", label: dict.nav.customers, icon: "customers", group: "premium" },
    { href: "/dashboard/conversatii", label: dict.nav.conversations, icon: "conversations", group: "premium" },
    { href: "/dashboard/widget", label: dict.nav.widget, icon: "widget", group: "premium" },
    { href: "/dashboard/integrations", label: dict.nav.integrations, icon: "integrations", group: "account" },
    { href: "/dashboard/billing", label: dict.nav.billing, icon: "billing", group: "account" },
    { href: "/dashboard/support", label: dict.nav.support, icon: "support", group: "account" },
  ];
}

/**
 * Sidebar entries for a tenant on the stored `plan`.
 * Business Store (and legacy Start): core items unlocked; Premium items stay visible with a lock and Premium badge.
 * Premium Services: all entries unlocked; Premium-only entries carry the Premium badge.
 * Server-side PREMIUM_SERVICES_PATHS gating is unchanged.
 */
export function buildDashboardNavItems(dict: Dictionary, plan: string): DashboardNavItem[] {
  const premium = normalizePlan(plan) === "premium";
  return allDashboardNavItems(dict).map((item) => {
    if (!isPremiumServicesPath(item.href)) return item;
    return {
      ...item,
      badge: premium ? undefined : dict.nav.premium,
      locked: !premium,
    };
  });
}
