"use client";

import { useActionState } from "react";
import { saveNotificationSettingsAction, type ActionState } from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Dictionary } from "@/i18n/ro";
import {
  CHANNEL_ORDER_PRESETS,
  NOTIFICATION_EVENTS,
  channelOrderPreset,
  type TenantNotificationSettings,
} from "@/lib/notifications/config";

const initial: ActionState = { ok: false, error: "" };

const EVENT_LABEL: Record<(typeof NOTIFICATION_EVENTS)[number], keyof Dictionary["notifications"]> = {
  created: "eventCreated",
  confirmed: "eventConfirmed",
  reminder_24h: "eventReminder24h",
  reminder_2h: "eventReminder2h",
  cancelled: "eventCancelled",
};

export function NotificationsSettingsForm({
  settings,
  dict,
}: {
  settings: TenantNotificationSettings;
  dict: Dictionary;
}) {
  const [state, action, pending] = useActionState(saveNotificationSettingsAction, initial);
  const copy = dict.notifications;
  const preset = channelOrderPreset(settings.channelOrder);

  return (
    <form action={action} className="cc-glass min-w-0 space-y-5 rounded-2xl p-5">
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="enabled" value="1" defaultChecked={settings.enabled} className="h-4 w-4" />
        {copy.master}
      </label>

      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          name="emailEnabled"
          value="1"
          defaultChecked={settings.emailEnabled}
          className="mt-0.5 h-4 w-4 shrink-0"
        />
        <span>
          {copy.emailEnabled}
          <span className="mt-1 block break-words text-muted-foreground">{copy.emailEnabledHint}</span>
        </span>
      </label>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{copy.eventsTitle}</legend>
        {NOTIFICATION_EVENTS.map((event) => (
          <label key={event} className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              name={`event_${event}`}
              value="1"
              defaultChecked={settings.events[event]}
              className="h-4 w-4"
            />
            {copy[EVENT_LABEL[event]]}
          </label>
        ))}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={copy.channelOrder}>
          <select
            name="channelOrder"
            defaultValue={preset}
            className="h-11 w-full min-w-0 rounded-md border border-border bg-card px-3 text-sm"
          >
            {Object.keys(CHANNEL_ORDER_PRESETS).map((key) => (
              <option key={key} value={key}>
                {key === "whatsapp" ? copy.channelWhatsApp : key === "sms" ? copy.channelSms : copy.channelWhatsAppSms}
              </option>
            ))}
          </select>
        </Field>
        <Field label={copy.language}>
          <select
            name="language"
            defaultValue={settings.language}
            className="h-11 w-full min-w-0 rounded-md border border-border bg-card px-3 text-sm"
          >
            <option value="ro">{copy.languageRo}</option>
            <option value="en">{copy.languageEn}</option>
          </select>
        </Field>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">{copy.quietHours}</legend>
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            name="quietHoursEnabled"
            value="1"
            defaultChecked={settings.quietHours.enabled}
            className="h-4 w-4"
          />
          {copy.quietHoursEnabled}
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={copy.quietStart}>
            <Input type="time" name="quietStart" defaultValue={settings.quietHours.start} />
          </Field>
          <Field label={copy.quietEnd}>
            <Input type="time" name="quietEnd" defaultValue={settings.quietHours.end} />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">{copy.templatesTitle}</legend>
        <p className="text-sm text-muted-foreground">{copy.templatesHint}</p>
        {NOTIFICATION_EVENTS.map((event) => (
          <Field key={event} label={copy[EVENT_LABEL[event]]}>
            <Input name={`template_${event}`} defaultValue={settings.templateNames[event]} maxLength={80} />
          </Field>
        ))}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">{copy.smsTitle}</legend>
        <Field label={copy.smsSender}>
          <Input name="smsSender" defaultValue={settings.smsSender} maxLength={32} />
        </Field>
        <p className="text-sm text-muted-foreground">{copy.smsSenderHint}</p>
        <Field label={copy.smsService}>
          <Input name="smsMessagingServiceSid" defaultValue={settings.smsMessagingServiceSid} maxLength={40} />
        </Field>
      </fieldset>

      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          name="skipRemindersForBlocked"
          value="1"
          defaultChecked={settings.skipRemindersForBlocked}
          className="h-4 w-4"
        />
        {copy.skipBlocked}
      </label>

      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-muted-foreground">{copy.saved}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? dict.common.loading : copy.save}
      </Button>
    </form>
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
