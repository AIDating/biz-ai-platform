"use client";

import { useActionState } from "react";
import { setClientNotificationsOptOutAction, type ActionState } from "@/app/dashboard/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Dictionary } from "@/i18n/ro";

const initial: ActionState = { ok: false, error: "" };

export function ClientNotificationsPanel({
  clientKey,
  optedOut,
  logs,
  dict,
  timezoneLabel,
}: {
  clientKey: string;
  optedOut: boolean;
  logs: Array<{
    id: string;
    event: string;
    channel: string;
    status: string;
    recipient: string;
    createdAtLabel: string;
  }>;
  dict: Dictionary;
  timezoneLabel?: string;
}) {
  const [state, action, pending] = useActionState(setClientNotificationsOptOutAction, initial);
  const copy = dict.customers;
  const statusCopy = dict.notifications;

  return (
    <section className="cc-glass space-y-4 rounded-2xl p-5">
      <div>
        <h2 className="font-display text-2xl">{copy.notificationsTitle}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{copy.notificationsHint}</p>
      </div>
      <form action={action} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="clientKey" value={clientKey} />
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="optedOut" value="1" defaultChecked={optedOut} className="h-4 w-4" />
          {copy.notificationsOptOut}
        </label>
        <Badge tone={optedOut ? "warn" : "good"}>
          {optedOut ? copy.notificationsOptOut : copy.notificationsOptIn}
        </Badge>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? dict.common.loading : dict.customers.saveCard}
        </Button>
      </form>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}

      <div>
        <h3 className="text-sm font-medium">{copy.notificationsHistory}</h3>
        {timezoneLabel ? <p className="text-xs text-muted-foreground">{timezoneLabel}</p> : null}
        {logs.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{copy.notificationsHistoryEmpty}</p>
        ) : (
          <div className="mt-2 overflow-hidden rounded-2xl border border-white/10">
            {logs.map((log) => (
              <article
                key={log.id}
                className="grid gap-2 border-b border-white/10 px-4 py-3 last:border-b-0 sm:grid-cols-[1fr_auto] sm:items-center"
              >
                <div>
                  <p className="text-sm font-medium">
                    {eventLabel(log.event, statusCopy)} · {channelLabel(log.channel)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {log.recipient || "—"} · {log.createdAtLabel}
                  </p>
                </div>
                <Badge tone={statusTone(log.status)}>{statusLabel(log.status, statusCopy)}</Badge>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function eventLabel(event: string, copy: Dictionary["notifications"]) {
  if (event === "created") return copy.eventCreated;
  if (event === "confirmed") return copy.eventConfirmed;
  if (event === "reminder_24h") return copy.eventReminder24h;
  if (event === "reminder_2h") return copy.eventReminder2h;
  if (event === "cancelled") return copy.eventCancelled;
  if (event === "trial_ending") return copy.eventTrialEnding;
  if (event === "trial_ended") return copy.eventTrialEnded;
  return event;
}

function statusLabel(status: string, copy: Dictionary["notifications"]) {
  if (status === "sent") return copy.statusSent;
  if (status === "failed") return copy.statusFailed;
  if (status === "opted_out") return copy.statusOptedOut;
  if (status === "pending") return copy.statusPending;
  return copy.statusSkipped;
}

function channelLabel(channel: string) {
  if (channel === "whatsapp") return "WhatsApp";
  if (channel === "sms") return "SMS";
  if (channel === "email") return "Email";
  return "—";
}

function statusTone(status: string): "good" | "warn" | "bad" | "neutral" {
  if (status === "sent") return "good";
  if (status === "failed") return "bad";
  if (status === "opted_out") return "warn";
  return "neutral";
}
