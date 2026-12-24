"use client";

import { useEffect, useRef } from "react";

export function AdminHeaderOffset() {
  const markerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const shell = markerRef.current?.closest(".rl-admin-shell");
    const header = shell?.querySelector(":scope > header");
    if (!(shell instanceof HTMLElement) || !(header instanceof HTMLElement)) return;

    const sync = () => {
      shell.style.setProperty("--rl-admin-header-offset", `${Math.ceil(header.getBoundingClientRect().height)}px`);
    };

    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  return <span ref={markerRef} hidden />;
}
