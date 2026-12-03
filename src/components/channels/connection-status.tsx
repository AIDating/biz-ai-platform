import Link from "next/link";
import { PlugZap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export type IntegrationRecordState = "enabled" | "disabled" | "missing";

/**
 * Connection status for a channel module. This stage has no provider integration,
 * so the provider is always shown as not connected. The existing Integration row
 * flag is shown separately and labelled as a database record only.
 */
export function ConnectionStatus({
  title,
  body,
  notConnectedLabel,
  setupRequiredLabel,
  recordLabel,
  recordStateLabel,
  recordNote,
  action,
}: {
  title: string;
  body: string;
  notConnectedLabel: string;
  setupRequiredLabel: string;
  recordLabel: string;
  recordStateLabel: string;
  recordNote: string;
  action?: { href: string; label: string };
}) {
  return (
    <Card className="border-[#e10600]/20 bg-[#fafafa]">
      <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-start">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#e10600]/30 bg-white text-[#e10600]"
          aria-hidden
        >
          <PlugZap className="h-6 w-6" strokeWidth={1.75} />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-2xl">{title}</h2>
            <Badge tone="warn">{notConnectedLabel}</Badge>
            <Badge tone="neutral">{setupRequiredLabel}</Badge>
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">{body}</p>
          <div className="space-y-1 text-sm">
            <p>
              <span className="text-muted-foreground">{recordLabel}: </span>
              <span className="font-medium">{recordStateLabel}</span>
            </p>
            <p className="text-xs text-muted-foreground">{recordNote}</p>
          </div>
          {action ? (
            <Button asChild size="sm" variant="brass">
              <Link href={action.href}>{action.label}</Link>
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
