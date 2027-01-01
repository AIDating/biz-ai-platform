"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Dictionary } from "@/i18n/ro";
import { ONBOARDING_STEP_IDS } from "@/lib/onboarding/types";
import { LOG_SEVERITIES, type LogRowSummary } from "@/lib/onboarding/log-events";

type Payload = {
  storage: "database" | "unavailable";
  events: LogRowSummary[];
};

export function OnboardingLogLive({ copy }: { copy: Dictionary["admin"]["logs"] }) {
  const [session, setSession] = useState("");
  const [step, setStep] = useState("");
  const [severity, setSeverity] = useState("");
  const [applied, setApplied] = useState({ session: "", step: "", severity: "" });
  const [payload, setPayload] = useState<Payload>({ storage: "database", events: [] });
  const [openId, setOpenId] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (applied.session) params.set("session", applied.session);
    if (applied.step) params.set("step", applied.step);
    if (applied.severity) params.set("severity", applied.severity);
    let cancelled = false;
    async function load() {
      const response = await fetch(`/api/admin/onboarding-logs?${params.toString()}`, { cache: "no-store" });
      if (!response.ok || cancelled) return;
      const body = (await response.json()) as Payload;
      if (!cancelled) setPayload(body);
    }
    void load();
    const id = window.setInterval(() => void load(), 3000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [applied]);

  return (
    <div className="space-y-4">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setApplied({ session: session.trim(), step, severity });
        }}
      >
        <label className="grid gap-1 text-sm">
          {copy.session}
          <Input value={session} onChange={(event) => setSession(event.target.value)} className="w-56" />
        </label>
        <label className="grid gap-1 text-sm">
          {copy.step}
          <select className="h-11 rounded-md border border-input bg-[#05070d]/70 px-2 text-foreground" value={step} onChange={(event) => setStep(event.target.value)}>
            <option value="">{copy.all}</option>
            {ONBOARDING_STEP_IDS.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          {copy.severity}
          <select
            className="h-11 rounded-md border border-input bg-[#05070d]/70 px-2 text-foreground"
            value={severity}
            onChange={(event) => setSeverity(event.target.value)}
          >
            <option value="">{copy.all}</option>
            {LOG_SEVERITIES.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit">{copy.apply}</Button>
        <span className="text-xs text-muted-foreground">{copy.live}</span>
      </form>
      {payload.storage === "unavailable" ? <p className="text-sm text-muted-foreground">{copy.unavailable}</p> : null}
      {payload.events.length === 0 ? <p className="text-sm text-muted-foreground">{copy.empty}</p> : null}
      <div className="rl-glass overflow-x-auto rounded-xl">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-white/[0.04] text-xs text-muted-foreground uppercase">
            <tr>
              <th className="px-3 py-2">{copy.when}</th>
              <th className="px-3 py-2">{copy.severity}</th>
              <th className="px-3 py-2">{copy.type}</th>
              <th className="px-3 py-2">{copy.step}</th>
              <th className="px-3 py-2">{copy.session}</th>
              <th className="px-3 py-2">{copy.detail}</th>
            </tr>
          </thead>
          <tbody>
            {payload.events.map((event) => (
              <tr key={event.id} className="border-t border-white/10 align-top">
                <td className="px-3 py-2 whitespace-nowrap">{event.createdAt.slice(11, 19)}</td>
                <td className="px-3 py-2">
                  <Badge tone={event.severity === "error" ? "bad" : event.severity === "warn" ? "warn" : "neutral"}>
                    {event.severity}
                  </Badge>
                </td>
                <td className="px-3 py-2">
                  <div>{event.eventType}</div>
                  <div className="text-xs text-muted-foreground">
                    {[event.action, event.errorCode, event.requestId].filter(Boolean).join(" · ")}
                  </div>
                </td>
                <td className="px-3 py-2">{event.stepId}</td>
                <td className="px-3 py-2 font-mono text-xs">{event.sessionKey.slice(0, 14)}</td>
                <td className="px-3 py-2">
                  <button type="button" className="underline" onClick={() => setOpenId(openId === event.id ? "" : event.id)}>
                    {event.correlationId.slice(0, 12)}
                  </button>
                  {event.componentPath ? <div className="text-xs text-muted-foreground">{event.componentPath}</div> : null}
                  {openId === event.id ? (
                    <pre className="mt-2 max-w-xl overflow-x-auto rounded-md bg-[#05070d]/80 p-2 text-xs text-[#f4f7fb]">{event.detail}</pre>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
