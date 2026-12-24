"use client";

import { ErrorLine, Field, TextControl, choiceClass } from "@/components/onboarding/fields";
import type { StepProps } from "@/components/onboarding/step-props";

export function PhoneStep({ data, errors, copy, onPatch }: StepProps) {
  const phone = data.phone;
  function patch(partial: Partial<typeof phone>) {
    onPatch("phone", { ...phone, ...partial });
  }
  return (
    <div className="space-y-4">
      <p className="inline-flex rounded-md border border-[#e10600] px-2 py-1 text-[11px] font-medium tracking-wide text-[#ff8a84] uppercase">
        {copy.soon}
      </p>
      <p className="text-sm text-muted-foreground">{copy.phone.soonNote}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className={choiceClass}>
          <input type="radio" name="phone-ai" checked={phone.interested === true} onChange={() => patch({ interested: true })} />
          {copy.phone.yes}
        </label>
        <label className={choiceClass}>
          <input type="radio" name="phone-ai" checked={phone.interested === false} onChange={() => patch({ interested: false })} />
          {copy.phone.no}
        </label>
      </div>
      <ErrorLine code={errors.interested} errors={copy.errors} />
      {phone.interested ? (
        <>
          <Field label={copy.phone.forward}>
            <TextControl value={phone.forwardNumber} maxLength={40} onChange={(event) => patch({ forwardNumber: event.target.value })} />
            <ErrorLine code={errors.forwardNumber} errors={copy.errors} />
          </Field>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className={choiceClass}>
              <input type="radio" name="voice" checked={phone.voice === "feminine"} onChange={() => patch({ voice: "feminine" })} />
              {copy.phone.feminine}
            </label>
            <label className={choiceClass}>
              <input type="radio" name="voice" checked={phone.voice === "masculine"} onChange={() => patch({ voice: "masculine" })} />
              {copy.phone.masculine}
            </label>
          </div>
        </>
      ) : null}
    </div>
  );
}
