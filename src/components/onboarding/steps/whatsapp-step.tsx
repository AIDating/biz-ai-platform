"use client";

import { ErrorLine, Field, TextControl, selectClass } from "@/components/onboarding/fields";
import type { StepProps } from "@/components/onboarding/step-props";

export function WhatsappStep({ data, errors, copy, onPatch }: StepProps) {
  const whatsapp = data.whatsapp;
  function patch(partial: Partial<typeof whatsapp>) {
    onPatch("whatsapp", { ...whatsapp, ...partial });
  }
  return (
    <div className="space-y-4">
      <p className="inline-flex border border-[#e10600] px-2 py-1 text-[11px] font-medium tracking-wide text-[#e10600] uppercase">
        {copy.soon}
      </p>
      <p className="text-sm text-muted-foreground">{copy.whatsapp.soonNote}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex items-center gap-2 border border-[#dedede] p-3 text-sm has-[:checked]:border-[#e10600]">
          <input type="radio" name="wa" checked={whatsapp.interested === true} onChange={() => patch({ interested: true })} />
          {copy.whatsapp.yes}
        </label>
        <label className="flex items-center gap-2 border border-[#dedede] p-3 text-sm has-[:checked]:border-[#e10600]">
          <input type="radio" name="wa" checked={whatsapp.interested === false} onChange={() => patch({ interested: false })} />
          {copy.whatsapp.no}
        </label>
      </div>
      <ErrorLine code={errors.interested} errors={copy.errors} />
      {whatsapp.interested ? (
        <>
          <Field label={copy.whatsapp.displayName}>
            <TextControl value={whatsapp.displayName} maxLength={80} onChange={(event) => patch({ displayName: event.target.value })} />
            <ErrorLine code={errors.displayName} errors={copy.errors} />
          </Field>
          <Field label={copy.whatsapp.language}>
            <select className={selectClass} value={whatsapp.language} onChange={(event) => patch({ language: event.target.value === "en" ? "en" : "ro" })}>
              <option value="ro">Română</option>
              <option value="en">English</option>
            </select>
          </Field>
        </>
      ) : null}
    </div>
  );
}
