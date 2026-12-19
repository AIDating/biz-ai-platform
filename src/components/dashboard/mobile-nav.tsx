"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { Menu, X } from "lucide-react";
import { DashboardNav } from "@/components/dashboard-nav";
import type { DashboardNavItem } from "@/lib/dashboard-nav-items";

export function MobileNav({
  items,
  openLabel,
  closeLabel,
  coreLabel,
  premiumLabel,
  lockedLabel,
}: {
  items: DashboardNavItem[];
  openLabel: string;
  closeLabel: string;
  coreLabel: string;
  premiumLabel: string;
  lockedLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (media.matches) setOpen(false);
    };
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/12 bg-white/5"
        aria-label={open ? closeLabel : openLabel}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
      </button>
      {open
        ? createPortal(
            <div className="dashboard-command-portal fixed inset-0 z-50 lg:hidden">
              <button
                type="button"
                className="absolute inset-0 bg-[#05070d]/70"
                aria-label={closeLabel}
                onClick={() => setOpen(false)}
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col overflow-y-auto border-r border-white/10 bg-[#080c16] p-4"
              >
                <p id={titleId} className="mb-4 text-sm font-medium">
                  {openLabel}
                </p>
                <DashboardNav
                  items={items}
                  coreLabel={coreLabel}
                  premiumLabel={premiumLabel}
                  lockedLabel={lockedLabel}
                  onNavigate={() => setOpen(false)}
                />
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
