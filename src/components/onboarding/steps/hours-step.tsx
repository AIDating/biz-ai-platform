"use client";

import { ErrorLine } from "@/components/onboarding/fields";
import type { StepProps } from "@/components/onboarding/step-props";
import type { OpeningDraft } from "@/lib/onboarding/types";
import { closingTimeToMinutes, minutesToTime, minutesToTimeInput, timeToMinutes } from "@/lib/time";

export function HoursStep({ data, errors, copy, dict, onPatch }: StepProps) {
  const openings = data.hours.openings;
  function update(index: number, partial: Partial<OpeningDraft>) {
    onPatch("hours", {
      openings: openings.map((opening, openingIndex) => (openingIndex === index ? { ...opening, ...partial } : opening)),
    });
  }
  return (
    <div className="space-y-3">
      <ErrorLine code={errors.openings} errors={copy.errors} />
      <ul className="space-y-2">
        {openings.map((opening, index) => (
          <li key={opening.dayOfWeek} className="grid min-w-0 items-center gap-2 rounded-lg border border-white/12 bg-white/[0.03] p-3 sm:grid-cols-[8rem_6rem_1fr_1fr]">
            <span className="text-sm font-medium">{dict.days[opening.dayOfWeek]}</span>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={opening.enabled} onChange={(event) => update(index, { enabled: event.target.checked })} />
              {opening.enabled ? copy.hours.open : copy.hours.closed}
            </label>
            <input
              type="time"
              disabled={!opening.enabled}
              value={minutesToTime(opening.startMin)}
              className="h-11 min-w-0 rounded-md border border-input bg-[rgba(5,7,13,0.72)] px-2 text-sm text-foreground"
              onChange={(event) => {
                const minutes = timeToMinutes(event.target.value);
                if (minutes != null) update(index, { startMin: minutes });
              }}
            />
            <input
              type="time"
              disabled={!opening.enabled}
              value={minutesToTimeInput(opening.endMin)}
              className="h-11 min-w-0 rounded-md border border-input bg-[rgba(5,7,13,0.72)] px-2 text-sm text-foreground"
              onChange={(event) => {
                const minutes = closingTimeToMinutes(event.target.value);
                if (minutes != null) update(index, { endMin: minutes });
              }}
            />
            <ErrorLine code={errors[`openings.${index}.endMin`]} errors={copy.errors} />
          </li>
        ))}
      </ul>
    </div>
  );
}
