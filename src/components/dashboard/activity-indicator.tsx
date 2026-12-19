"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Bell } from "lucide-react";

export type ActivityItem = {
  id: string;
  title: string;
  detail: string;
  when: string;
  href: string;
};

export function ActivityIndicator({
  count,
  items,
  label,
  emptyLabel,
}: {
  count: number;
  items: ActivityItem[];
  label: string;
  emptyLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-foreground"
        aria-label={label}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        <Bell className="h-4 w-4" />
        {count > 0 ? (
          <span className="absolute -top-1 -right-1 min-w-4 rounded-full bg-[#e10600] px-1 text-center text-[10px] font-semibold text-white">
            {count}
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          id={menuId}
          className="dashboard-glass absolute right-0 z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-xl p-3"
        >
          <p className="mb-2 text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">{label}</p>
          {items.length === 0 ? <p className="text-sm text-muted-foreground">{emptyLabel}</p> : null}
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  className="block rounded-lg px-2 py-1.5 hover:bg-white/5"
                  onClick={() => setOpen(false)}
                >
                  <p className="truncate text-sm font-medium">{item.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.detail} · {item.when}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
