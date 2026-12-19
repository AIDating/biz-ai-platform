import Link from "next/link";
import { logoutAction } from "@/app/dashboard/actions";
import { ActivityIndicator, type ActivityItem } from "@/components/dashboard/activity-indicator";
import { AgentToggle } from "@/components/dashboard/agent-toggle";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { LocaleSwitch } from "@/components/locale-switch";
import { Logo } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n";
import type { Dictionary } from "@/i18n/ro";
import type { DashboardNavItem } from "@/lib/dashboard-nav-items";

export function DashboardTopBar({
  dict,
  locale,
  businessName,
  ownerName,
  planLabel,
  statusLabel,
  statusTone,
  agentEnabled,
  notificationCount,
  activity,
  items,
  adminHref,
}: {
  dict: Dictionary;
  locale: Locale;
  businessName: string;
  ownerName: string;
  planLabel: string;
  statusLabel: string;
  statusTone: "good" | "warn" | "bad" | "neutral";
  agentEnabled: boolean;
  notificationCount: number;
  activity: ActivityItem[];
  items: DashboardNavItem[];
  adminHref?: string;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#05070d]/80 backdrop-blur-xl">
      <div className="flex min-w-0 items-center gap-2 px-3 py-3 sm:gap-3 sm:px-5">
        <div className="flex shrink-0 items-center gap-2">
          <MobileNav
            items={items}
            openLabel={dict.dash.openMenu}
            closeLabel={dict.dash.closeMenu}
            coreLabel={dict.dash.navCore}
            premiumLabel={dict.dash.navPremium}
            lockedLabel={dict.dash.locked}
          />
          <div className="lg:hidden">
            <LocaleSwitch locale={locale} label={dict.localeLabel} compact />
          </div>
        </div>
        <Logo href="/dashboard" light className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{businessName}</p>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
            <Badge tone="neutral" className="max-w-full truncate">
              {planLabel}
            </Badge>
            <Badge tone={statusTone}>{statusLabel}</Badge>
          </div>
        </div>
        <div className="hidden items-center gap-3 md:flex">
          <AgentToggle enabled={agentEnabled} onLabel={dict.dash.agentToggleOn} offLabel={dict.dash.agentToggleOff} />
        </div>
        <ActivityIndicator
          count={notificationCount}
          items={activity}
          label={dict.dash.activity}
          emptyLabel={dict.dash.emptyActivity}
        />
        <div className="hidden lg:block">
          <LocaleSwitch locale={locale} label={dict.localeLabel} />
        </div>
        <details className="relative shrink-0">
          <summary className="flex h-10 max-w-[4.75rem] cursor-pointer list-none items-center truncate rounded-lg border border-white/12 bg-white/5 px-2 text-sm sm:max-w-[9rem] sm:px-3">
            {ownerName}
          </summary>
          <div className="dashboard-glass absolute right-0 z-50 mt-2 w-52 rounded-xl p-3">
            <p className="truncate text-sm font-medium">{ownerName}</p>
            <p className="truncate text-xs text-muted-foreground">{businessName}</p>
            {adminHref ? (
              <Link href={adminHref} className="mt-3 block text-sm text-[#e10600]">
                {dict.admin.open}
              </Link>
            ) : null}
            <form action={logoutAction} className="mt-3">
              <Button type="submit" variant="outline" size="sm" className="w-full">
                {dict.nav.logout}
              </Button>
            </form>
          </div>
        </details>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-white/10 px-3 py-2 md:hidden">
        <AgentToggle enabled={agentEnabled} onLabel={dict.dash.agentToggleOn} offLabel={dict.dash.agentToggleOff} />
      </div>
    </header>
  );
}
