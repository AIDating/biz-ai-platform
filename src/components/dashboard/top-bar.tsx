"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Menu, X } from "lucide-react";
import { logoutAction, setAgentEnabledAction } from "@/app/dashboard/actions";
import { DashboardNav } from "@/components/dashboard-nav";
import { LocaleSwitch } from "@/components/locale-switch";
import { RedLineSwooshLogo } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { Locale } from "@/i18n";
import type { DashboardNavItem } from "@/lib/dashboard-nav-items";
import { normalizePlan } from "@/lib/billing";

const PLAN_NAMES = {
  business: "RedLine Business Store",
  premium: "RedLine Premium Services",
} as const;

export type DashboardTopBarCopy = {
  localeLabel: string;
  logout: string;
  openMenu: string;
  closeMenu: string;
  coreGroup: string;
  premiumGroup: string;
  accountGroup: string;
  locked: string;
  adminOpen: string;
  agentOn: string;
  agentOff: string;
  notifications: string;
  notificationsEmpty: string;
  profile: string;
  planLabel: string;
  statusActive: string;
  statusTrial: string;
  statusSuspended: string;
};

export function DashboardTopBar({
  locale,
  copy,
  tenantName,
  userName,
  userEmail,
  plan,
  status,
  agentEnabled,
  activityCount,
  activityItems,
  items,
  adminHref,
}: {
  locale: Locale;
  copy: DashboardTopBarCopy;
  tenantName: string;
  userName: string;
  userEmail: string;
  plan: string;
  status: string;
  agentEnabled: boolean;
  activityCount: number;
  activityItems: { id: string; title: string; detail: string }[];
  items: DashboardNavItem[];
  adminHref?: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActivityOpen(false);
        setProfileOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  const planName = PLAN_NAMES[normalizePlan(plan)];
  const statusLabel =
    status === "active" ? copy.statusActive : status === "suspended" ? copy.statusSuspended : copy.statusTrial;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#05070d]/80 backdrop-blur-xl sm:z-[60]">
        <div className="flex min-h-16 items-center gap-3 px-3 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <RedLineSwooshLogo className="shrink-0 text-[1.2rem] sm:text-[1.5rem]" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{tenantName}</p>
              <p className="hidden truncate text-[11px] text-[#9aa8c2] lg:block">{userName}</p>
            </div>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <Badge tone="warn">{planName}</Badge>
            <Badge tone={status === "active" ? "good" : status === "suspended" ? "bad" : "neutral"}>{statusLabel}</Badge>
          </div>

          <form action={setAgentEnabledAction} className="flex items-center gap-2">
            <input type="hidden" name="enabled" value={agentEnabled ? "0" : "1"} />
            <span className="hidden text-[11px] font-semibold tracking-[0.14em] text-[#c5cddd] uppercase sm:inline">
              {agentEnabled ? copy.agentOn : copy.agentOff}
            </span>
            <Switch
              checked={agentEnabled}
              onCheckedChange={(checked) => {
                const form = document.getElementById("agent-enabled-desktop") as HTMLFormElement | null;
                const input = form?.elements.namedItem("enabled") as HTMLInputElement | null;
                if (input) input.value = checked ? "1" : "0";
                form?.requestSubmit();
              }}
              aria-label={agentEnabled ? copy.agentOn : copy.agentOff}
            />
          </form>
          <form id="agent-enabled-desktop" action={setAgentEnabledAction} className="hidden">
            <input type="hidden" name="enabled" value={agentEnabled ? "0" : "1"} />
          </form>

          <div className="relative">
            <button
              type="button"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/12 text-white"
              aria-label={copy.notifications}
              aria-expanded={activityOpen}
              onClick={() => {
                setActivityOpen((value) => !value);
                setProfileOpen(false);
              }}
            >
              <Bell className="h-4 w-4" />
              {activityCount > 0 ? (
                <span className="absolute -top-1 -right-1 min-w-4 rounded-full bg-[#e10600] px-1 text-[10px] font-semibold text-white">
                  {activityCount}
                </span>
              ) : null}
            </button>
            {activityOpen ? (
              <div className="absolute right-0 mt-2 w-64 rounded-lg border border-white/12 bg-[#0a0f1d] p-3 text-sm shadow-[0_18px_50px_-28px_rgba(56,132,255,0.45)]">
                <p className="font-medium text-white">{copy.notifications}</p>
                {activityItems.length === 0 ? (
                  <p className="mt-1 text-[#9aa8c2]">{copy.notificationsEmpty}</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {activityItems.map((item) => (
                      <li key={item.id}>
                        <p className="truncate text-white">{item.title}</p>
                        <p className="truncate text-[11px] text-[#9aa8c2]">{item.detail}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>

          <div className="relative hidden sm:block">
            <button
              type="button"
              className="inline-flex h-10 items-center rounded-md border border-white/12 px-3 text-sm text-white"
              aria-expanded={profileOpen}
              onClick={() => {
                setProfileOpen((value) => !value);
                setActivityOpen(false);
              }}
            >
              {copy.profile}
            </button>
            {profileOpen ? (
              <div className="absolute right-0 mt-2 w-56 rounded-lg border border-white/12 bg-[#0a0f1d] p-3 text-sm">
                <p className="truncate font-medium text-white">{userName}</p>
                <p className="truncate text-[#9aa8c2]">{userEmail}</p>
                <p className="mt-2 text-[#9aa8c2]">
                  {copy.planLabel}: {planName}
                </p>
                {adminHref ? (
                  <Link href={adminHref} className="mt-3 block text-[#e10600]">
                    {copy.adminOpen}
                  </Link>
                ) : null}
                <form action={logoutAction} className="mt-3">
                  <Button type="submit" variant="outline" size="sm" className="w-full">
                    {copy.logout}
                  </Button>
                </form>
              </div>
            ) : null}
          </div>

          <div className="lg:hidden">
            <LocaleSwitch locale={locale} label={copy.localeLabel} />
          </div>
          <div className="hidden lg:block">
            <LocaleSwitch locale={locale} label={copy.localeLabel} />
          </div>

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/12 text-white lg:hidden"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? copy.closeMenu : copy.openMenu}
            onClick={() => setMenuOpen((value) => !value)}
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {menuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/55"
            aria-label={copy.closeMenu}
            onClick={() => setMenuOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col overflow-y-auto border-r border-white/10 bg-[#0a0f1d] p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
              <RedLineSwooshLogo className="text-[1.25rem]" />
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/12 text-white"
                aria-label={copy.closeMenu}
                onClick={() => setMenuOpen(false)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-sm text-[#9aa8c2]">{tenantName}</p>
            <div className="mb-4 flex flex-wrap gap-2">
              <Badge tone="warn">{planName}</Badge>
              <Badge>{statusLabel}</Badge>
            </div>
            <form action={setAgentEnabledAction} className="mb-4 flex items-center justify-between gap-3 rounded-md border border-white/10 px-3 py-2">
              <input type="hidden" name="enabled" value={agentEnabled ? "0" : "1"} />
              <span className="text-sm text-white">{agentEnabled ? copy.agentOn : copy.agentOff}</span>
              <Switch
                checked={agentEnabled}
                onCheckedChange={(checked) => {
                  const form = document.getElementById("agent-enabled-form-mobile") as HTMLFormElement | null;
                  const input = form?.elements.namedItem("enabled") as HTMLInputElement | null;
                  if (input) input.value = checked ? "1" : "0";
                  form?.requestSubmit();
                }}
                aria-label={agentEnabled ? copy.agentOn : copy.agentOff}
              />
            </form>
            <form id="agent-enabled-form-mobile" action={setAgentEnabledAction} className="hidden">
              <input type="hidden" name="enabled" value={agentEnabled ? "0" : "1"} />
            </form>
            <DashboardNav
              items={items}
              coreLabel={copy.coreGroup}
              premiumLabel={copy.premiumGroup}
              accountLabel={copy.accountGroup}
              lockedLabel={copy.locked}
              onNavigate={() => setMenuOpen(false)}
            />
            {adminHref ? (
              <Link href={adminHref} className="mt-4 block px-3 text-sm text-[#e10600]" onClick={() => setMenuOpen(false)}>
                {copy.adminOpen}
              </Link>
            ) : null}
            <form action={logoutAction} className="mt-6">
              <Button type="submit" variant="outline" size="sm" className="w-full">
                {copy.logout}
              </Button>
            </form>
          </aside>
        </div>
      ) : null}
    </>
  );
}
