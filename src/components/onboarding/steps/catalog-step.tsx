"use client";

import { ErrorLine, Field, TextControl, selectClass } from "@/components/onboarding/fields";
import type { StepProps } from "@/components/onboarding/step-props";
import { emptyCatalogItem } from "@/lib/onboarding/defaults";
import type { CatalogDraftItem } from "@/lib/onboarding/types";
import { SERVICE_CURRENCIES } from "@/lib/fx";
import { formatDurationLabel } from "@/lib/stay";

export function CatalogStep({ data, errors, copy, dict, onPatch }: StepProps) {
  const items = data.catalog.items;
  const premium = data.plan.planId === "premium";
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
        <div key={index} className="grid gap-3 border border-[#ececec] p-3 sm:grid-cols-2">
          <Field label={copy.catalog.name}>
            <TextControl value={item.name} maxLength={80} onChange={(event) => update(index, { name: event.target.value })} />
            <ErrorLine code={errors[`items.${index}.name`]} errors={copy.errors} />
          </Field>
          <Field label={copy.catalog.duration}>
            <TextControl
              inputMode="numeric"
              value={item.durationMin ?? ""}
              onChange={(event) => {
                const raw = event.target.value.trim();
                update(index, { durationMin: raw === "" ? null : Number(raw) });
              }}
            />
            {item.durationMin != null && item.durationMin >= 60 ? (
              <p className="text-xs text-muted-foreground">
                {formatDurationLabel(item.durationMin, dict.appointments.durationDays.includes("zile") ? "ro" : "en")}
              </p>
            ) : null}
            <ErrorLine code={errors[`items.${index}.durationMin`]} errors={copy.errors} />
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
              className="h-11 text-sm underline"
              onClick={() => commit(items.length === 1 ? [emptyCatalogItem()] : items.filter((_, itemIndex) => itemIndex !== index))}
            >
              {copy.catalog.remove}
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="h-11 border border-[#dedede] px-3 text-sm"
        disabled={items.length >= 30}
        onClick={() => commit([...items, emptyCatalogItem()])}
      >
        {copy.catalog.add}
      </button>
      {items.length >= 30 ? <p className="text-sm text-destructive">{copy.catalog.limit}</p> : null}
    </div>
  );
}
