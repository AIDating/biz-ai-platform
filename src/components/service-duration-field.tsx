"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import {
  durationDraft,
  durationUnitLabel,
  labelAmount,
  minutesFieldFromParts,
  SERVICE_DURATION_UNITS,
  type ServiceDurationUnit,
} from "@/lib/service-duration";
import { formatDurationLabel } from "@/lib/stay";

export function ServiceDurationField({
  defaultMinutes,
  locale,
  name,
  error,
  placeholder,
  initiallyInvalid = false,
  onChange,
}: {
  defaultMinutes: number | null;
  locale: "ro" | "en";
  /** Posts `name`, `nameAmount`, and `nameUnit`. Omit on screens that keep minutes in memory. */
  name?: string;
  error: string;
  placeholder?: string;
  /** An invalid value was stored as 0 and the field remounted empty. Keep the range error visible. */
  initiallyInvalid?: boolean;
  onChange?: (minutes: number | null, invalid: boolean) => void;
}) {
  const initial = durationDraft(defaultMinutes);
  const [amount, setAmount] = useState(initial.amount);
  const [unit, setUnit] = useState<ServiceDurationUnit>(initial.unit);
  const [keptInvalid, setKeptInvalid] = useState(initiallyInvalid);
  const posted = minutesFieldFromParts(amount, unit);
  const invalid = posted === "invalid" || (keptInvalid && posted === "");
  const minutes = posted !== "" && posted !== "invalid" ? Number(posted) : null;
  const hint = humanHint(amount, unit, minutes, locale);
  const amountForLabel = labelAmount(amount);

  function commit(nextAmount: string, nextUnit: ServiceDurationUnit) {
    setAmount(nextAmount);
    setUnit(nextUnit);
    setKeptInvalid(false);
    if (!onChange) return;
    const nextPosted = minutesFieldFromParts(nextAmount, nextUnit);
    if (nextPosted === "invalid") onChange(null, true);
    else if (nextPosted === "") onChange(null, false);
    else onChange(Number(nextPosted), false);
  }

  return (
    <div className="space-y-1.5">
      <div className="flex">
        <Input
          value={amount}
          inputMode={unit === "hours" ? "decimal" : "numeric"}
          placeholder={placeholder}
          aria-invalid={invalid}
          autoComplete="off"
          className="min-w-0 rounded-r-none"
          onChange={(event) => commit(event.target.value, unit)}
        />
        <select
          value={unit}
          aria-label={locale === "ro" ? "Unitate" : "Unit"}
          className="h-11 w-[7.5rem] shrink-0 rounded-r-md border border-l-0 border-input bg-white px-2 text-sm outline-none focus-visible:border-[#e10600] focus-visible:ring-1 focus-visible:ring-[#e10600]"
          onChange={(event) => commit(amount, event.target.value as ServiceDurationUnit)}
        >
          {SERVICE_DURATION_UNITS.map((option) => (
            <option key={option} value={option}>
              {durationUnitLabel(option, amountForLabel, locale)}
            </option>
          ))}
        </select>
      </div>
      {name ? (
        <>
          <input type="hidden" name={`${name}Amount`} value={amount} />
          <input type="hidden" name={`${name}Unit`} value={unit} />
          <input type="hidden" name={name} value={posted} />
        </>
      ) : null}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {invalid ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function humanHint(amount: string, unit: ServiceDurationUnit, minutes: number | null, locale: "ro" | "en") {
  if (minutes == null || minutes < 60 || unit === "days") return "";
  const label = formatDurationLabel(minutes, locale);
  const numeric = Number(amount.trim().replace(",", "."));
  if (!Number.isFinite(numeric)) return label;
  const plain = `${numeric} ${durationUnitLabel(unit, numeric, locale)}`;
  return label === plain ? "" : label;
}
