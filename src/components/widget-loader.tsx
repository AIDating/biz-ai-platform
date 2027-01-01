"use client";

import { useEffect } from "react";
import type { WidgetTheme } from "@/lib/widget-theme";

export function WidgetLoader({
  publicKey,
  locale = "ro",
  theme = "light",
}: {
  publicKey: string;
  locale?: "ro" | "en";
  theme?: WidgetTheme;
}) {
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "/widget.js";
    script.async = true;
    script.dataset.key = publicKey;
    script.dataset.lang = locale;
    if (theme === "dark") script.dataset.theme = "dark";
    document.body.appendChild(script);
    return () => {
      script.remove();
      document.getElementById("redline-launcher")?.remove();
      document.getElementById("redline-frame")?.remove();
    };
  }, [publicKey, locale, theme]);
  return null;
}
