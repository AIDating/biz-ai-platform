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

export type DashboardNavGroup = "core" | "premium";

export type DashboardNavItem = {
  href: string;
  label: string;
  icon: DashboardNavIcon;
  group: DashboardNavGroup;
  badge?: string;
  locked?: boolean;
};

/** All left sidebar entries, in the approved command-center order. */
export function allDashboardNavItems(dict: Dictionary): DashboardNavItem[] {
  return [
    { href: "/dashboard", label: dict.nav.overview, icon: "overview", group: "core" },
    { href: "/dashboard/agent", label: dict.nav.aiAgent, icon: "agent", group: "core" },
    { href: "/dashboard/ai-studio", label: dict.nav.aiStudio, icon: "aiStudio", group: "core" },
    { href: "/dashboard/marketing", label: dict.nav.advertising, icon: "marketing", group: "core" },
    { href: "/dashboard/analytics", label: dict.nav.analytics, icon: "analytics", group: "core" },
    { href: "/dashboard/phone-ai", label: dict.nav.aiPhoneCalls, icon: "phoneAi", group: "premium" },
    { href: "/dashboard/whatsapp", label: dict.nav.whatsapp, icon: "whatsapp", group: "premium" },
    { href: "/dashboard/programari", label: dict.nav.bookings, icon: "appointments", group: "premium" },
    { href: "/dashboard/clienti", label: dict.nav.crm, icon: "customers", group: "premium" },
    { href: "/dashboard/conversatii", label: dict.nav.conversations, icon: "conversations", group: "premium" },
    { href: "/dashboard/widget", label: dict.nav.websiteWidget, icon: "widget", group: "premium" },
  ];
}

/**
 * Sidebar entries for a tenant on the stored `plan`.
 * Business Store (and legacy Start): core items unlocked; Premium items stay visible with a lock.
 * Premium Services: all entries unlocked. Server-side PREMIUM_SERVICES_PATHS gating is unchanged.
 */
export function buildDashboardNavItems(dict: Dictionary, plan: string): DashboardNavItem[] {
  const premium = normalizePlan(plan) === "premium";
  return allDashboardNavItems(dict).map((item) => {
    if (!isPremiumServicesPath(item.href)) return item;
    if (premium) return { ...item, badge: dict.nav.premium };
    return { ...item, badge: dict.nav.premium, locked: true };
  });
}
