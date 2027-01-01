"use client";

import Link from "next/link";
import { useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/i18n/ro";
import { cn } from "@/lib/cn";
import { widgetEmbedPath, widgetSnippet, type WidgetTheme } from "@/lib/widget-theme";

export function WidgetSettingsPanel({
  origin,
  publicKey,
  locale,
  copy,
}: {
  origin: string;
  publicKey: string;
  locale: "ro" | "en";
  copy: Dictionary["widgetPage"];
}) {
  const [theme, setTheme] = useState<WidgetTheme>("light");
  const snippet = widgetSnippet({ origin, publicKey, theme });
  const previewSrc = widgetEmbedPath(publicKey, locale, theme);
  const dark = theme === "dark";

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border bg-card p-5">
        <div className="mb-4">
          <p className="text-sm font-medium">{copy.themeLabel}</p>
          <div className="mt-2 inline-flex overflow-hidden rounded-full border border-white/20 bg-white/5" role="group" aria-label={copy.themeLabel}>
            {(["light", "dark"] as const).map((value) => {
              const selected = theme === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setTheme(value)}
                  className={cn(
                    "min-h-11 px-4 text-sm font-medium",
                    selected ? "bg-[#e10600] text-white" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {value === "light" ? copy.themeLight : copy.themeDark}
                </button>
              );
            })}
          </div>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{copy.themeHint}</p>
        </div>
        <pre className="overflow-x-auto border border-border bg-muted p-4 text-sm text-foreground shadow-[inset_0_2px_0_#E10600]">{snippet}</pre>
        <div className="mt-3 flex flex-wrap gap-2">
          <CopyButton value={snippet} label={copy.copy} copiedLabel={copy.copied} />
          <Button asChild variant="outline">
            <Link href={`/preview/${publicKey}`}>{copy.openTest}</Link>
          </Button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{copy.hint}</p>
      </div>
      <div>
        <h2 className="mb-3 font-display text-2xl">{copy.preview}</h2>
        <iframe
          title={copy.preview}
          src={previewSrc}
          data-theme={theme}
          className={cn(
            "h-[min(560px,calc(100dvh-22rem))] w-full max-w-sm rounded-[28px] border border-border",
            dark ? "bg-[#05070d]" : "cc-keep-light bg-white",
          )}
        />
      </div>
    </div>
  );
}
