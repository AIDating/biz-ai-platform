import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DashboardNav } from "@/components/dashboard-nav";
import { DashboardOwnerChat } from "@/components/dashboard-owner-chat";
import { DashboardTopBar } from "@/components/dashboard/top-bar";
import { getDictionary, getLocale } from "@/i18n";
import { isPlatformAdmin } from "@/lib/admin-access";
import { requireUser } from "@/lib/auth";
import { hasPremiumPlan, normalizePlan } from "@/lib/billing";
import { loadDashboardChrome } from "@/lib/command-center";
import { buildDashboardNavItems } from "@/lib/dashboard-nav-items";
import { llmMode } from "@/lib/llm";
import { onboardingBlocksApp } from "@/lib/onboarding/skips";
import { ownerQuickActionsForPlan } from "@/lib/owner-quick-actions";
import { formatWhen } from "@/lib/time";

export const instant = false;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="dashboard-command-center min-h-screen" />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

function statusTone(status: string): "good" | "warn" | "bad" | "neutral" {
  if (status === "active") return "good";
  if (status === "trial") return "warn";
  if (status === "suspended") return "bad";
  return "neutral";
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
  const plan = chrome.plan;
  const items = buildDashboardNavItems(dict, plan);
  const mode = llmMode();
  const planLabel =
    normalizePlan(plan) === "premium" ? dict.admin.planPremium : dict.admin.planBusiness;
  const statusLabel =
    chrome.status === "active"
      ? dict.admin.statusActive
      : chrome.status === "trial"
        ? dict.admin.statusTrial
        : chrome.status === "suspended"
          ? dict.admin.statusSuspended
          : chrome.status || dict.dash.statusUnknown;
  const activity = chrome.activity.map((item) => ({
    id: item.id,
    title: item.title,
    detail: item.detail,
    when: formatWhen(item.at, chrome.timezone, locale),
    href: item.href,
  }));
  const quickActions = ownerQuickActionsForPlan(plan).map((action) => ({
    id: action.id,
    label: locale === "en" ? action.promptEn : action.promptRo,
  }));

  return (
    <div className="dashboard-command-center">
      <DashboardTopBar
        dict={dict}
        locale={locale}
        businessName={user.tenantName || chrome.businessName}
        ownerName={user.name}
        planLabel={planLabel}
        statusLabel={statusLabel}
        statusTone={statusTone(chrome.status)}
        agentEnabled={chrome.agentEnabled}
        notificationCount={chrome.notificationCount}
        activity={activity}
        items={items}
        adminHref={isPlatformAdmin(user) ? "/admin" : undefined}
      />
      <div className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="hidden border-r border-white/10 lg:block lg:min-h-[calc(100vh-4.5rem)]">
          <div className="sticky top-[4.5rem] px-3 py-5">
            <DashboardNav
              items={items}
              coreLabel={dict.dash.navCore}
              premiumLabel={dict.dash.navPremium}
              lockedLabel={dict.dash.locked}
            />
          </div>
        </aside>
        <div className="min-w-0">
          <div className="px-4 py-8 pb-36 sm:px-8 sm:pb-40">
            {mode.id === "mock" ? (
              <p className="mb-6 border-l-2 border-[#e10600] px-4 py-1 text-sm text-muted-foreground">{dict.dash.mockBanner}</p>
            ) : (
              <p className="mb-6 border-l-2 border-white/30 px-4 py-1 text-sm">
                {dict.dash.liveBanner.replaceAll("{model}", mode.model)}
              </p>
            )}
            {children}
          </div>
        </div>
      </div>
      <DashboardOwnerChat
        copy={dict.ownerChat}
        locale={locale}
        hasPremiumServices={hasPremiumPlan(plan)}
        quickActions={quickActions}
      />
    </div>
  );
}
