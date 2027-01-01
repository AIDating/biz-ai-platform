"use client";

import { ErrorLine, Field, TextControl, selectClass } from "@/components/onboarding/fields";
import type { StepProps } from "@/components/onboarding/step-props";
import { TIMEZONES } from "@/lib/services";

export function BusinessStep({ data, errors, copy, onPatch }: StepProps) {
  const business = data.business;
  function patch(partial: Partial<typeof business>) {
    onPatch("business", { ...business, ...partial });
  }
  return (
    <div className="grid gap-4">
      <Field label={copy.business.name}>
        <TextControl value={business.businessName} maxLength={80} onChange={(event) => patch({ businessName: event.target.value })} />
        <ErrorLine code={errors.businessName} errors={copy.errors} />
      </Field>
      <Field label={copy.business.description}>
        <textarea
          value={business.description}
          maxLength={2000}
          className="min-h-28 w-full rounded-md border border-input bg-[rgba(5,7,13,0.72)] px-3 py-2 text-sm text-foreground outline-none focus-visible:border-[#e10600]"
          onChange={(event) => patch({ description: event.target.value })}
        />
        <ErrorLine code={errors.description} errors={copy.errors} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={copy.business.phone} hint={copy.business.phoneHint}>
          <TextControl value={business.phone} maxLength={40} onChange={(event) => patch({ phone: event.target.value })} />
          <ErrorLine code={errors.phone} errors={copy.errors} />
        </Field>
        <Field label={copy.business.city}>
          <TextControl value={business.city} maxLength={80} onChange={(event) => patch({ city: event.target.value })} />
          <ErrorLine code={errors.city} errors={copy.errors} />
        </Field>
      </div>
      <Field label={copy.business.timezone}>
        <select className={selectClass} value={business.timezone} onChange={(event) => patch({ timezone: event.target.value })}>
          {TIMEZONES.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </select>
        <ErrorLine code={errors.timezone} errors={copy.errors} />
      </Field>
    </div>
  );
}
