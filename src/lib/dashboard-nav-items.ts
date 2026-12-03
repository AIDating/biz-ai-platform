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

/** Left sidebar entries, in display order. WhatsApp and Phone AI come after the existing nine. */
export function buildDashboardNavItems(dict: Dictionary): DashboardNavItem[] {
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
      badge: dict.nav.premium,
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
      badge: dict.nav.premium,
    },
    { href: "/dashboard/whatsapp", label: dict.nav.whatsapp, icon: "whatsapp" },
    { href: "/dashboard/phone-ai", label: dict.nav.phoneAi, icon: "phoneAi" },
  ];
}
