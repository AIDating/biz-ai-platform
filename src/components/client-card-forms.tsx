"use client";

import { useActionState } from "react";
import {
  saveClientCardAction,
  setClientBlockedAction,
  type ActionState,
} from "@/app/dashboard/actions";
import { BlockedClientBanner } from "@/components/blocked-client-banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Dictionary } from "@/i18n/ro";
import type { ClientPreferences } from "@/lib/clients";

const initial: ActionState = { ok: false, error: "" };

export function ClientCardForms({
  clientKey,
  staffNotes,
  preferences,
  isBlocked,
  blockedReason,
  dict,
}: {
  clientKey: string;
  staffNotes: string;
  preferences: ClientPreferences;
  isBlocked: boolean;
  blockedReason: string;
  dict: Dictionary;
}) {
  const [saveState, saveAction, savePending] = useActionState(saveClientCardAction, initial);
  const [blockState, blockAction, blockPending] = useActionState(setClientBlockedAction, initial);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form action={saveAction} className="cc-glass space-y-3 rounded-2xl p-5">
        <input type="hidden" name="clientKey" value={clientKey} />
        <h2 className="font-display text-2xl">{dict.customers.preferences}</h2>
        <Field label={dict.customers.preferredWorker}>
          <Input name="preferredWorker" defaultValue={preferences.preferredWorker} maxLength={80} />
        </Field>
        <Field label={dict.customers.preferredTime}>
          <Input name="preferredTime" defaultValue={preferences.preferredTime} maxLength={80} />
        </Field>
        <Field label={dict.customers.preferenceNotes}>
          <Textarea name="preferenceNotes" defaultValue={preferences.notes} maxLength={500} />
        </Field>
        <Field label={dict.customers.staffNotes}>
          <Textarea name="staffNotes" defaultValue={staffNotes} maxLength={2000} />
        </Field>
        {saveState.error ? <p className="text-sm text-destructive">{saveState.error}</p> : null}
        {saveState.ok ? <p className="text-sm text-muted-foreground">{dict.customers.saved}</p> : null}
        <Button type="submit" disabled={savePending}>
          {savePending ? dict.common.loading : dict.customers.saveCard}
        </Button>
      </form>

      <form action={blockAction} className="cc-glass space-y-3 rounded-2xl p-5">
        <input type="hidden" name="clientKey" value={clientKey} />
        <input type="hidden" name="isBlocked" value={isBlocked ? "0" : "1"} />
        <h2 className="font-display text-2xl">{dict.customers.blockTitle}</h2>
        <p className="text-sm text-muted-foreground">{dict.customers.blockHint}</p>
        {isBlocked ? <BlockedClientBanner message={dict.customers.blockedBanner} /> : null}
        {isBlocked ? null : (
          <Field label={dict.customers.blockReason}>
            <Input name="blockedReason" defaultValue={blockedReason} maxLength={300} />
          </Field>
        )}
        {isBlocked && blockedReason ? <p className="text-sm">{blockedReason}</p> : null}
        {blockState.error ? <p className="text-sm text-destructive">{blockState.error}</p> : null}
        <Button type="submit" variant={isBlocked ? "secondary" : "destructive"} disabled={blockPending}>
          {blockPending ? dict.common.loading : isBlocked ? dict.customers.unblock : dict.customers.block}
        </Button>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
