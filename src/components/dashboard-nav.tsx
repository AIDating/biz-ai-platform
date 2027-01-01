"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  CircleHelp,
  Clapperboard,
  Code2,
  LayoutDashboard,
  Lock,
  Megaphone,
  Bell,
  MessageCircle,
  MessagesSquare,
  PhoneCall,
  Plug,
  Receipt,
  ShoppingBag,
  Users,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { DashboardNavItem } from "@/lib/dashboard-nav-items";

const ICONS = {
  overview: LayoutDashboard,
  customers: Users,
  conversations: MessagesSquare,
  appointments: CalendarDays,
  agent: ShoppingBag,
  widget: Code2,
  marketing: Megaphone,
  analytics: BarChart3,
  aiStudio: Clapperboard,
  whatsapp: MessageCircle,
  phoneAi: PhoneCall,
  notifications: Bell,
  integrations: Plug,
  billing: Receipt,
  support: CircleHelp,
} as const;

export function DashboardNav({
  items,
  coreLabel,
  premiumLabel,
  accountLabel,
  lockedLabel,
  onNavigate,
}: {
  items: DashboardNavItem[];
  coreLabel: string;
  premiumLabel: string;
  accountLabel: string;
  lockedLabel: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const core = items.filter((item) => item.group === "core");
  const premium = items.filter((item) => item.group === "premium");
  const account = items.filter((item) => item.group === "account");

  return (
    <nav className="flex flex-col gap-5">
      <NavGroup
        label={coreLabel}
        items={core}
        pathname={pathname}
        lockedLabel={lockedLabel}
        onNavigate={onNavigate}
      />
      <NavGroup
        label={premiumLabel}
        items={premium}
        pathname={pathname}
        lockedLabel={lockedLabel}
        onNavigate={onNavigate}
      />
      <div className="border-t border-white/10 pt-4">
        <NavGroup
          label={accountLabel}
          items={account}
          pathname={pathname}
          lockedLabel={lockedLabel}
          onNavigate={onNavigate}
        />
      </div>
    </nav>
  );
}

function NavGroup({
  label,
  items,
  pathname,
  lockedLabel,
  onNavigate,
}: {
  label: string;
  items: DashboardNavItem[];
  pathname: string;
  lockedLabel: string;
  onNavigate?: () => void;
}) {
  return (
    <div>
      <p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.18em] text-[#9aa8c2] uppercase">{label}</p>
      <div className="flex flex-col gap-1">
        {items.map((item) => {
          const Icon = ICONS[item.icon];
          const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2 rounded-md border-l-2 px-3 py-2 text-sm",
                active
                  ? "border-[#e10600] bg-white/8 text-white"
                  : "border-transparent text-[#c5cddd] hover:bg-white/5 hover:text-white",
                item.locked ? "opacity-90" : "",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="min-w-0 flex-1 leading-snug">{item.label}</span>
              {item.locked ? <Lock className="h-3.5 w-3.5 shrink-0 text-[#e10600]" aria-label={lockedLabel} /> : null}
              {item.badge ? (
                <span className="rounded-sm px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#e10600] uppercase ring-1 ring-[#e10600]">
                  {item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
