"use client";

import { ErrorLine, Field, TextControl, panelClass, selectClass } from "@/components/onboarding/fields";
import type { StepProps } from "@/components/onboarding/step-props";
import { emptyCatalogItem } from "@/lib/onboarding/defaults";
import type { CatalogDraftItem } from "@/lib/onboarding/types";
import { ServiceDurationField } from "@/components/service-duration-field";
import { SERVICE_CURRENCIES } from "@/lib/fx";

export function CatalogStep({ data, errors, copy, dict, onPatch }: StepProps) {
  const items = data.catalog.items;
  const premium = data.plan.planId === "premium";
  const locale = dict.appointments.durationDays.includes("zile") ? "ro" : "en";
  function commit(next: CatalogDraftItem[]) {
    onPatch("catalog", { items: next });
  }
  function update(index: number, partial: Partial<CatalogDraftItem>) {
    commit(items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...partial } : item)));
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{premium ? copy.catalog.serviceHint : copy.catalog.productHint}</p>
      <ErrorLine code={errors.items} errors={copy.errors} />
      {items.map((item, index) => (
        <div key={item.id} data-catalog-id={item.id} className={`grid min-w-0 gap-3 sm:grid-cols-2 ${panelClass}`}>
          <Field label={copy.catalog.name}>
            <TextControl value={item.name} maxLength={80} onChange={(event) => update(index, { name: event.target.value })} />
            <ErrorLine code={errors[`items.${index}.name`]} errors={copy.errors} />
          </Field>
          <Field label={copy.catalog.duration}>
            <ServiceDurationField
              defaultMinutes={item.durationMin != null && item.durationMin >= 1 ? item.durationMin : null}
              initiallyInvalid={item.durationMin === 0}
              locale={locale}
              error={copy.errors.catalog_duration_range}
              onChange={(minutes, invalid) => update(index, { durationMin: invalid ? 0 : minutes })}
            />
            {/* The field owns the range message and clears it as soon as the value is valid.
                Step errors stay until the next submit, so showing them here would duplicate
                the message and leave it up after the duration is fixed. */}
            <ErrorLine
              code={
                errors[`items.${index}.durationMin`] === "catalog_duration_range"
                  ? undefined
                  : errors[`items.${index}.durationMin`]
              }
              errors={copy.errors}
            />
          </Field>
          <Field label={copy.catalog.price}>
            <TextControl
              inputMode="decimal"
              value={item.price ?? ""}
              onChange={(event) => {
                const raw = event.target.value.trim().replace(",", ".");
                update(index, { price: raw === "" ? null : Number(raw) });
              }}
            />
            <ErrorLine code={errors[`items.${index}.price`]} errors={copy.errors} />
          </Field>
          <Field label={copy.catalog.currency}>
            <select
              className={selectClass}
              value={item.currency}
              onChange={(event) => update(index, { currency: event.target.value === "GBP" ? "GBP" : "RON" })}
            >
              {SERVICE_CURRENCIES.map((currency) => (
                <option key={currency} value={currency}>
                  {currency}
                </option>
              ))}
            </select>
          </Field>
          <Field label={copy.catalog.note}>
            <TextControl value={item.note} maxLength={160} onChange={(event) => update(index, { note: event.target.value })} />
          </Field>
          <div className="flex items-end">
            <button
              type="button"
              className="h-11 text-sm text-[#c5cddd] underline"
              onClick={() => commit(items.length === 1 ? [emptyCatalogItem()] : items.filter((_, itemIndex) => itemIndex !== index))}
            >
              {copy.catalog.remove}
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="h-11 rounded-md border border-white/16 bg-white/[0.04] px-3 text-sm text-white"
        disabled={items.length >= 30}
        onClick={() => commit([...items, emptyCatalogItem()])}
      >
        {copy.catalog.add}
      </button>
      {items.length >= 30 ? <p className="text-sm text-destructive">{copy.catalog.limit}</p> : null}
    </div>
  );
}
