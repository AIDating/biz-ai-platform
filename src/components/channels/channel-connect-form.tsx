"use client";

import { useActionState } from "react";
import {
  savePhoneChannelAction,
  saveWhatsAppChannelAction,
  type ActionState,
} from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Dictionary } from "@/i18n/ro";

const initialState: ActionState = { ok: false, error: "" };

type FieldSpec = {
  name: string;
  label: string;
  secret?: boolean;
  placeholder?: string;
  hint?: string;
};

export type ChannelConnectFormProps = {
  channel: "whatsapp" | "phone";
  dict: Dictionary;
  webhookUrl: string;
  fields: Record<string, string>;
  secretHints: Record<string, string>;
  enabled: boolean;
};

/**
 * Credential form for one channel. Secrets are never sent back to the browser:
 * the field shows a masked hint and an empty submit keeps the stored value.
 */
export function ChannelConnectForm({
  channel,
  dict,
  webhookUrl,
  fields,
  secretHints,
  enabled,
}: ChannelConnectFormProps) {
  const c = dict.channels.connect;
  const action = channel === "whatsapp" ? saveWhatsAppChannelAction : savePhoneChannelAction;
  const [state, formAction, pending] = useActionState(action, initialState);

  const specs: FieldSpec[] =
    channel === "whatsapp"
      ? [
          { name: "wabaId", label: dict.whatsapp.credentials.wabaId },
          { name: "phoneNumberId", label: dict.whatsapp.credentials.phoneNumberId },
          { name: "accessToken", label: dict.whatsapp.credentials.systemUserToken, secret: true },
          { name: "appSecret", label: dict.whatsapp.credentials.appSecret, secret: true },
          { name: "verifyToken", label: dict.whatsapp.credentials.verifyToken, secret: true },
        ]
      : [
          { name: "accountSid", label: dict.phoneAi.credentials.accountSid },
          { name: "phoneNumber", label: dict.phoneAi.credentials.phoneNumber },
          { name: "authToken", label: dict.phoneAi.credentials.apiKey, secret: true },
        ];

  return (
    <form action={formAction} className="space-y-4">
      <div className="rounded-2xl border bg-muted/40 p-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{c.webhook}</p>
        <p className="mt-1 break-all font-mono text-xs">{webhookUrl}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {channel === "whatsapp" ? c.webhookHintWhatsApp : c.webhookHintPhone}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {specs.map((spec) => {
          const hint = secretHints[spec.name];
          return (
            <div key={spec.name} className="space-y-1.5">
              <Label htmlFor={`${channel}-${spec.name}`}>{spec.label}</Label>
              <Input
                id={`${channel}-${spec.name}`}
                name={spec.name}
                type={spec.secret ? "password" : "text"}
                autoComplete="off"
                defaultValue={spec.secret ? "" : (fields[spec.name] ?? "")}
                placeholder={spec.secret ? (hint ? hint : c.secretPlaceholder) : spec.placeholder}
                maxLength={spec.secret ? 600 : 80}
              />
              {spec.secret ? <p className="text-xs text-muted-foreground">{c.secretKept}</p> : null}
            </div>
          );
        })}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="channelEnabled"
          defaultChecked={enabled}
          className="size-4 rounded border"
        />
        {c.enableLabel}
      </label>

      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-muted-foreground">{c.saved}</p> : null}

      <Button type="submit" disabled={pending}>
        {pending ? dict.common.loading : c.save}
      </Button>
    </form>
  );
}
