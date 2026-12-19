"use client";

import { useRef } from "react";
import { setAgentEnabledAction } from "@/app/dashboard/actions";
import { Switch } from "@/components/ui/switch";

export function AgentToggle({
  enabled,
  onLabel,
  offLabel,
}: {
  enabled: boolean;
  onLabel: string;
  offLabel: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form ref={formRef} action={setAgentEnabledAction} className="flex items-center gap-2">
      <input type="hidden" name="enabled" value={enabled ? "0" : "1"} />
      <span className="hidden text-xs font-medium tracking-wide text-muted-foreground uppercase sm:inline">
        {enabled ? onLabel : offLabel}
      </span>
      <Switch
        checked={enabled}
        aria-label={enabled ? onLabel : offLabel}
        onCheckedChange={() => formRef.current?.requestSubmit()}
      />
    </form>
  );
}
