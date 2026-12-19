"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bot,
  CalendarDays,
  Clapperboard,
  Code2,
  LayoutDashboard,
  Lock,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  PhoneCall,
  Users,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { DashboardNavGroup, DashboardNavIcon } from "@/lib/dashboard-nav-items";

const ICONS = {
  overview: LayoutDashboard,
  customers: Users,
  conversations: MessagesSquare,
  appointments: CalendarDays,
  agent: Bot,
  widget: Code2,
  marketing: Megaphone,
  analytics: BarChart3,
  aiStudio: Clapperboard,
  whatsapp: MessageCircle,
  phoneAi: PhoneCall,
} as const;

export function DashboardNav({
  items,
  coreLabel,
  premiumLabel,
  lockedLabel,
  onNavigate,
}: {
  items: {
    href: string;
    label: string;
    icon: DashboardNavIcon;
    group?: DashboardNavGroup;
    badge?: string;
    locked?: boolean;
  }[];
  coreLabel?: string;
  premiumLabel?: string;
  lockedLabel?: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const core = items.filter((item) => item.group !== "premium");
  const premium = items.filter((item) => item.group === "premium");

  return (
    <nav className="flex flex-col gap-4">
      <NavGroup
        items={core}
        pathname={pathname}
        heading={coreLabel}
        lockedLabel={lockedLabel}
        onNavigate={onNavigate}
      />
      {premium.length > 0 ? (
        <NavGroup
          items={premium}
          pathname={pathname}
          heading={premiumLabel}
          lockedLabel={lockedLabel}
          onNavigate={onNavigate}
        />
      ) : null}
    </nav>
  );
}

function NavGroup({
  items,
  pathname,
  heading,
  lockedLabel,
  onNavigate,
}: {
  items: {
    href: string;
    label: string;
    icon: DashboardNavIcon;
    badge?: string;
    locked?: boolean;
  }[];
  pathname: string;
  heading?: string;
  lockedLabel?: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-1">
      {heading ? (
        <p className="px-3 pb-1 text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
          {heading}
        </p>
      ) : null}
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm",
              active
                ? "border-[#e10600]/50 bg-[#e10600]/12 text-foreground"
                : "border-transparent text-muted-foreground hover:border-white/10 hover:bg-white/5 hover:text-foreground",
              item.locked ? "opacity-90" : null,
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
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
  );
}
