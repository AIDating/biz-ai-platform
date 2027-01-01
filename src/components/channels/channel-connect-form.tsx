"use client";

import { useActionState, useState } from "react";
import {
  savePhoneChannelAction,
  saveWhatsAppChannelAction,
  type ActionState,
} from "@/app/dashboard/actions";
import { ConnectionTestButton } from "@/components/channels/connection-test-button";
import { ElevenLabsVoicePicker, TwilioNumberPicker } from "@/components/channels/phone-easy-connect";
import { ProviderAccountLink } from "@/components/channels/provider-account-link";
import { CopyButton, copyText } from "@/components/copy-button";
import { ELEVENLABS_API_KEYS_URL } from "@/lib/channels/provider-links";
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
  maxLength?: number;
};

function randomVerifyToken() {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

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
  const [verifyToken, setVerifyToken] = useState("");
  const [verifyCopied, setVerifyCopied] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState(fields.phoneNumber ?? "");
  const [voiceId, setVoiceId] = useState(fields.elevenLabsVoiceId ?? "");
  const formId = `channel-credentials-${channel}`;

  const specs: FieldSpec[] =
    channel === "whatsapp"
      ? [
          { name: "wabaId", label: dict.whatsapp.credentials.wabaId },
          { name: "phoneNumberId", label: dict.whatsapp.credentials.phoneNumberId },
          { name: "accessToken", label: dict.whatsapp.credentials.systemUserToken, secret: true, maxLength: 1000 },
          { name: "appSecret", label: dict.whatsapp.credentials.appSecret, secret: true },
          { name: "verifyToken", label: dict.whatsapp.credentials.verifyToken, secret: true },
        ]
      : [
          { name: "accountSid", label: dict.phoneAi.credentials.accountSid },
          { name: "phoneNumber", label: dict.phoneAi.credentials.phoneNumber, placeholder: "+40722123456" },
          { name: "authToken", label: dict.phoneAi.credentials.apiKey, secret: true },
        ];

  return (
    <form id={formId} action={formAction} className="space-y-4">
      <div className="rounded-2xl border bg-muted/40 p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{c.webhook}</p>
            <p className="mt-1 break-all font-mono text-xs">{webhookUrl}</p>
          </div>
          <CopyButton value={webhookUrl} label={c.copy} copiedLabel={c.copied} size="sm" />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {channel === "whatsapp" ? c.webhookHintWhatsApp : c.webhookHintPhone}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {specs.map((spec) => {
          const hint = secretHints[spec.name];
          const isVerify = spec.name === "verifyToken";
          const isPhoneNumber = channel === "phone" && spec.name === "phoneNumber";
          return (
            <div key={spec.name} className="space-y-1.5">
              <Label htmlFor={`${channel}-${spec.name}`}>{spec.label}</Label>
              <Input
                id={`${channel}-${spec.name}`}
                name={spec.name}
                type={spec.secret ? "password" : "text"}
                autoComplete="off"
                value={isVerify ? verifyToken : isPhoneNumber ? phoneNumber : undefined}
                onChange={
                  isVerify
                    ? (event) => setVerifyToken(event.target.value)
                    : isPhoneNumber
                      ? (event) => setPhoneNumber(event.target.value)
                      : undefined
                }
                defaultValue={isVerify || isPhoneNumber || spec.secret ? undefined : (fields[spec.name] ?? "")}
                placeholder={spec.secret ? (hint ? hint : c.secretPlaceholder) : spec.placeholder}
                maxLength={spec.maxLength ?? (spec.secret ? 600 : 80)}
              />
              {spec.secret ? <p className="text-xs text-muted-foreground">{c.secretKept}</p> : null}
              {isVerify ? (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="secondary" onClick={() => setVerifyToken(randomVerifyToken())}>
                    {c.generateVerifyToken}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={!verifyToken}
                    onClick={async () => {
                      const ok = await copyText(verifyToken);
                      if (!ok) return;
                      setVerifyCopied(true);
                      window.setTimeout(() => setVerifyCopied(false), 1600);
                    }}
                  >
                    {verifyCopied ? c.copied : c.copyVerifyToken}
                  </Button>
                </div>
              ) : null}
            </div>
          );
        })}
        {channel === "phone" ? (
          <TwilioNumberPicker phoneNumber={phoneNumber} onPhoneNumber={setPhoneNumber} copy={dict.phoneAi.easy} />
        ) : null}
      </div>

      {channel === "phone" ? (
        <fieldset className="space-y-3 rounded-2xl border border-dashed p-3">
          <legend className="px-1 text-sm font-medium">{dict.phoneAi.elevenLabs.title}</legend>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="max-w-2xl text-sm text-muted-foreground">{dict.phoneAi.elevenLabs.body}</p>
            <ProviderAccountLink href={ELEVENLABS_API_KEYS_URL} label={c.openKeys} />
          </div>
          <p className="text-xs text-muted-foreground">{dict.phoneAi.elevenLabs.where}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="phone-elevenLabsApiKey">{dict.phoneAi.elevenLabs.apiKey}</Label>
              <Input
                id="phone-elevenLabsApiKey"
                name="elevenLabsApiKey"
                type="password"
                autoComplete="off"
                placeholder={secretHints.elevenLabsApiKey || c.secretPlaceholder}
                maxLength={400}
              />
              <p className="text-xs text-muted-foreground">{c.secretKept}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone-elevenLabsVoiceId">{dict.phoneAi.elevenLabs.voiceId}</Label>
              <Input
                id="phone-elevenLabsVoiceId"
                name="elevenLabsVoiceId"
                type="text"
                autoComplete="off"
                value={voiceId}
                onChange={(event) => setVoiceId(event.target.value)}
                placeholder="21m00Tcm4TlvDq8ikWAM"
                maxLength={80}
              />
              <p className="text-xs text-muted-foreground">{dict.phoneAi.elevenLabs.voiceHint}</p>
            </div>
            <ElevenLabsVoicePicker
              voiceId={voiceId}
              onVoiceId={setVoiceId}
              hasSavedKey={Boolean(secretHints.elevenLabsApiKey)}
              copy={dict.phoneAi.elevenLabs}
            />
          </div>
          {secretHints.elevenLabsApiKey ? (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="clearElevenLabsApiKey" className="mt-1 size-4 rounded border" />
              <span>
                {dict.phoneAi.elevenLabs.clear}
                <span className="mt-0.5 block text-xs text-muted-foreground">{dict.phoneAi.elevenLabs.clearHint}</span>
              </span>
            </label>
          ) : null}
        </fieldset>
      ) : null}

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="channelEnabled" defaultChecked={enabled} className="size-4 rounded border" />
        {c.enableLabel}
      </label>

      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-muted-foreground">{c.saved}</p> : null}

      <div className="space-y-3">
        <Button type="submit" disabled={pending}>
          {pending ? dict.common.loading : c.save}
        </Button>
        <ConnectionTestButton
          formId={formId}
          channel={channel}
          testLabel={c.test}
          testingLabel={c.testing}
          failedLabel={c.testFailed}
          hint={c.testHint}
        />
      </div>
    </form>
  );
}
