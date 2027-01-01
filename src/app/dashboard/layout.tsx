import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DashboardNav } from "@/components/dashboard-nav";
import { DashboardOwnerChat } from "@/components/dashboard-owner-chat";
import { DashboardTopBar } from "@/components/dashboard/top-bar";
import { getDictionary, getLocale } from "@/i18n";
import { isPlatformAdmin } from "@/lib/admin-access";
import { requireUser } from "@/lib/auth";
import { localizeActivityDetail, localizeActivityTitle } from "@/lib/activity-labels";
import { loadDashboardChrome } from "@/lib/command-center";
import { buildDashboardNavItems } from "@/lib/dashboard-nav-items";
import { llmMode } from "@/lib/llm";
import { onboardingBlocksApp } from "@/lib/onboarding/skips";

export const instant = false;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#05070d]" />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (!user.tenantId) {
    if (isPlatformAdmin(user)) redirect("/admin");
    redirect("/login");
  }
  if (onboardingBlocksApp()) redirect("/onboarding");
  const [dict, locale, chrome] = await Promise.all([
    getDictionary(),
    getLocale(),
    loadDashboardChrome(user.tenantId),
  ]);
  const mode = llmMode();
  const items = buildDashboardNavItems(dict, chrome.plan);
  const adminHref = isPlatformAdmin(user) ? "/admin" : undefined;

  return (
    <div className="dashboard-command-center min-h-screen overflow-x-clip">
      <DashboardTopBar
        locale={locale}
        copy={{
          localeLabel: dict.localeLabel,
          logout: dict.nav.logout,
          openMenu: dict.nav.openMenu,
          closeMenu: dict.nav.closeMenu,
          coreGroup: dict.nav.coreGroup,
          premiumGroup: dict.nav.premiumGroup,
          accountGroup: dict.nav.accountGroup,
          locked: dict.nav.locked,
          adminOpen: dict.admin.open,
          agentOn: dict.dash.agentToggleOn,
          agentOff: dict.dash.agentToggleOff,
          notifications: dict.dash.notifications,
          notificationsEmpty: dict.dash.notificationsEmpty,
          profile: dict.dash.profile,
          planLabel: dict.dash.planLabel,
          statusActive: dict.dash.statusActive,
          statusTrial: dict.dash.statusTrial,
          statusSuspended: dict.dash.statusSuspended,
        }}
        tenantName={user.tenantName || chrome.tenantName}
        userName={user.name}
        userEmail={user.email}
        plan={chrome.plan}
        status={chrome.status}
        agentEnabled={chrome.agentEnabled}
        activityCount={chrome.activityCount}
        activityItems={chrome.activityItems.map((item) => ({
          id: item.id,
          title: localizeActivityTitle(item, dict),
          detail: localizeActivityDetail(item, dict),
        }))}
        items={items}
        adminHref={adminHref}
      />
      <div className="dashboard-command-body lg:grid lg:grid-cols-[19rem_1fr]">
        <aside className="hidden border-r border-white/10 lg:sticky lg:top-16 lg:flex lg:h-[calc(100vh-4rem)] lg:flex-col lg:overflow-y-auto">
          <div className="flex flex-col px-3 py-6">
            <DashboardNav
              items={items}
              coreLabel={dict.nav.coreGroup}
              premiumLabel={dict.nav.premiumGroup}
              accountLabel={dict.nav.accountGroup}
              lockedLabel={dict.nav.locked}
            />
          </div>
        </aside>
        <div className="min-w-0">
          <div className="px-4 py-8 pb-20 sm:px-8 sm:pb-16">
            {mode.id === "mock" ? (
              <p className="mb-6 border-l-2 border-[#e10600] px-4 py-1 text-sm text-muted-foreground">{dict.dash.mockBanner}</p>
            ) : (
              <p className="mb-6 border-l-2 border-white/40 px-4 py-1 text-sm">
                {dict.dash.liveBanner.replaceAll("{model}", mode.model)}
              </p>
            )}
            {children}
          </div>
          <DashboardOwnerChat
            copy={dict.ownerChat}
            locale={locale}
            plan={chrome.plan}
            hasPremiumServices={chrome.premium}
          />
        </div>
      </div>
    </div>
  );
}
