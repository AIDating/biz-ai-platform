"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { Dictionary } from "@/i18n/ro";
import { TWILIO_PHONE_SID } from "@/lib/channels/sid";

type TwilioNumber = {
  sid: string;
  phoneNumber: string;
  friendlyName: string;
  voiceEnabled: boolean;
  webhookStatus: "configured" | "other" | "missing";
};

type VoiceOption = {
  voiceId: string;
  name: string;
  detail: string;
};

const selectClass =
  "flex h-11 w-full rounded-md border border-input bg-white px-3 text-sm text-foreground outline-none focus-visible:border-[#e10600] focus-visible:ring-1 focus-visible:ring-[#e10600]";

function fieldValue(id: string) {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el.value : "";
}

function dialKey(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits ? `+${digits}` : "";
}

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  let json: Record<string, unknown> | null = null;
  try {
    json = (await response.json()) as Record<string, unknown>;
  } catch {
    json = null;
  }
  return { ok: response.ok && json?.ok === true, json };
}

function asNumbers(value: unknown): TwilioNumber[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is TwilioNumber => {
    if (!item || typeof item !== "object") return false;
    const record = item as TwilioNumber;
    return TWILIO_PHONE_SID.test(record.sid) && typeof record.phoneNumber === "string" && record.phoneNumber.startsWith("+");
  });
}

function asVoices(value: unknown): VoiceOption[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is VoiceOption => {
    if (!item || typeof item !== "object") return false;
    const record = item as VoiceOption;
    return typeof record.voiceId === "string" && record.voiceId.length > 0 && typeof record.name === "string";
  });
}

function numberLabel(item: TwilioNumber, copy: Dictionary["phoneAi"]["easy"]) {
  const status =
    item.webhookStatus === "configured"
      ? copy.statusConfigured
      : item.webhookStatus === "other"
        ? copy.statusOther
        : copy.statusMissing;
  const name = item.friendlyName ? ` · ${item.friendlyName}` : "";
  const voice = item.voiceEnabled ? "" : ` · ${copy.noVoice}`;
  return `${item.phoneNumber}${name} · ${status}${voice}`;
}

/** Loads the Twilio account's numbers and can point the chosen one at the tenant webhook. */
export function TwilioNumberPicker({
  phoneNumber,
  onPhoneNumber,
  copy,
}: {
  phoneNumber: string;
  onPhoneNumber: (value: string) => void;
  copy: Dictionary["phoneAi"]["easy"];
}) {
  const [pending, setPending] = useState<"numbers" | "webhook" | null>(null);
  const [numbers, setNumbers] = useState<TwilioNumber[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const matched = numbers.find((item) => dialKey(item.phoneNumber) === dialKey(phoneNumber) && dialKey(phoneNumber));

  async function loadNumbers() {
    setPending("numbers");
    try {
      const result = await postJson("/api/dashboard/channels/phone/numbers", {
        accountSid: fieldValue("phone-accountSid"),
        authToken: fieldValue("phone-authToken"),
      });
      if (result.ok) setNumbers(asNumbers(result.json?.numbers));
      setMessage({ ok: result.ok, text: String(result.json?.message || copy.numbersFailed) });
    } catch {
      setMessage({ ok: false, text: copy.numbersFailed });
    } finally {
      setPending(null);
    }
  }

  async function configureWebhook() {
    if (!matched) return;
    setPending("webhook");
    try {
      const result = await postJson("/api/dashboard/channels/phone/webhook", {
        accountSid: fieldValue("phone-accountSid"),
        authToken: fieldValue("phone-authToken"),
        phoneNumberSid: matched.sid,
      });
      if (result.ok) {
        setNumbers((current) =>
          current.map((item) => (item.sid === matched.sid ? { ...item, webhookStatus: "configured" } : item)),
        );
      }
      setMessage({ ok: result.ok, text: String(result.json?.message || copy.webhookFailed) });
    } catch {
      setMessage({ ok: false, text: copy.webhookFailed });
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-3 sm:col-span-2">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={loadNumbers} disabled={pending !== null}>
          {pending === "numbers" ? copy.loadingNumbers : copy.loadNumbers}
        </Button>
        {matched ? (
          <Button type="button" variant="secondary" onClick={configureWebhook} disabled={pending !== null}>
            {pending === "webhook" ? copy.configuringWebhook : copy.configureWebhook}
          </Button>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">{copy.numbersHint}</p>
      {numbers.length > 0 ? (
        <div className="space-y-1.5">
          <Label htmlFor="phone-twilio-number">{copy.numbersPlaceholder}</Label>
          <select
            id="phone-twilio-number"
            className={selectClass}
            value={matched?.sid ?? ""}
            onChange={(event) => {
              const picked = numbers.find((item) => item.sid === event.target.value);
              if (picked) onPhoneNumber(picked.phoneNumber);
            }}
          >
            <option value="">{copy.numbersPlaceholder}</option>
            {numbers.map((item) => (
              <option key={item.sid} value={item.sid}>
                {numberLabel(item, copy)}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      {message ? (
        <p aria-live="polite" className={message.ok ? "text-sm text-muted-foreground" : "text-sm text-destructive"}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}

/** Loads ElevenLabs voices into a dropdown. The Voice ID field stays editable. */
export function ElevenLabsVoicePicker({
  voiceId,
  onVoiceId,
  hasSavedKey,
  copy,
}: {
  voiceId: string;
  onVoiceId: (value: string) => void;
  hasSavedKey: boolean;
  copy: Dictionary["phoneAi"]["elevenLabs"];
}) {
  const [pending, setPending] = useState(false);
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const loadVoices = useCallback(async () => {
    setPending(true);
    try {
      const box = document.querySelector('#channel-credentials-phone input[name="clearElevenLabsApiKey"]');
      const result = await postJson("/api/dashboard/channels/phone/voices", {
        elevenLabsApiKey: fieldValue("phone-elevenLabsApiKey"),
        clearElevenLabsApiKey: box instanceof HTMLInputElement && box.checked,
      });
      if (result.ok) setVoices(asVoices(result.json?.voices));
      setMessage({ ok: result.ok, text: String(result.json?.message || copy.voicesFailed) });
    } catch {
      setMessage({ ok: false, text: copy.voicesFailed });
    } finally {
      setPending(false);
    }
  }, [copy.voicesFailed]);

  useEffect(() => {
    if (!hasSavedKey) return;
    const handle = window.setTimeout(() => {
      void loadVoices();
    }, 0);
    return () => window.clearTimeout(handle);
  }, [hasSavedKey, loadVoices]);

  const selected = voices.some((voice) => voice.voiceId === voiceId) ? voiceId : "";

  return (
    <div className="space-y-2 sm:col-span-2">
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => void loadVoices()} disabled={pending}>
          {pending ? copy.loadingVoices : copy.loadVoices}
        </Button>
      </div>
      {voices.length > 0 ? (
        <div className="space-y-1.5">
          <Label htmlFor="phone-elevenlabs-voice">{copy.voicesPlaceholder}</Label>
          <select
            id="phone-elevenlabs-voice"
            className={selectClass}
            value={selected}
            onChange={(event) => {
              if (event.target.value) onVoiceId(event.target.value);
            }}
          >
            <option value="">{copy.voicesPlaceholder}</option>
            {voices.map((voice) => (
              <option key={voice.voiceId} value={voice.voiceId}>
                {voice.detail ? `${voice.name} · ${voice.detail}` : voice.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <p className="text-xs text-muted-foreground">{copy.voicesHint}</p>
      {message ? (
        <p aria-live="polite" className={message.ok ? "text-sm text-muted-foreground" : "text-sm text-destructive"}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
