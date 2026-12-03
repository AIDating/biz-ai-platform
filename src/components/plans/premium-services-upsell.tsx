import Link from "next/link";
import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Dictionary } from "@/i18n/ro";
import { UPGRADE_PATH } from "@/lib/upgrade-offer";

/** Shown instead of a Premium Services-only dashboard section when the tenant is on Business Store. */
export function PremiumServicesUpsell({ dict }: { dict: Dictionary }) {
  const copy = dict.planGate;
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="max-w-3xl">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-4xl">{copy.title}</h1>
          <Badge tone="warn">{copy.badge}</Badge>
        </div>
      </div>
      <Card className="border-[#e10600]/20 bg-[#fafafa]">
        <CardContent className="flex flex-col gap-4 py-8 sm:flex-row sm:items-start">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#e10600]/30 bg-white text-[#e10600]"
            aria-hidden
          >
            <Lock className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <div className="min-w-0 space-y-4">
            <p className="max-w-2xl text-sm text-muted-foreground">{copy.body}</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="brass">
                <Link href={UPGRADE_PATH}>{copy.cta}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/dashboard">{copy.back}</Link>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
