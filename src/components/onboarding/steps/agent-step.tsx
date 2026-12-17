"use client";

import { ErrorLine, Field, TextControl, selectClass } from "@/components/onboarding/fields";
import type { StepProps } from "@/components/onboarding/step-props";
import { BUSINESS_SLOT_PRESETS, TONE_KEYS, type ToneKey } from "@/lib/services";
import { formatSlotPreset } from "@/lib/stay";

export function AgentStep({ data, errors, copy, dict, onPatch }: StepProps) {
  const agent = data.agent;
  function patch(partial: Partial<typeof agent>) {
    onPatch("agent", { ...agent, ...partial });
  }
  return (
    <div className="grid gap-4">
      <Field label={copy.agentStep.greeting}>
        <TextControl value={agent.greeting} maxLength={300} onChange={(event) => patch({ greeting: event.target.value })} />
        <ErrorLine code={errors.greeting} errors={copy.errors} />
      </Field>
      <Field label={copy.agentStep.tone}>
        <div className="grid gap-2 sm:grid-cols-2">
          {TONE_KEYS.map((tone) => (
            <label key={tone} className="flex items-center gap-2 border border-[#dedede] p-3 text-sm has-[:checked]:border-[#e10600]">
              <input
                type="radio"
                name="tone"
                checked={agent.tone === tone}
                onChange={() => patch({ tone: tone as ToneKey })}
              />
              {dict.tones[tone]}
            </label>
          ))}
        </div>
        <ErrorLine code={errors.tone} errors={copy.errors} />
      </Field>
      <Field label={copy.agentStep.instructions} hint={dict.agent.instructionsHint}>
        <textarea
          value={agent.customInstructions}
          maxLength={4000}
          className="min-h-28 w-full rounded-md border border-input bg-white px-3 py-2 text-sm outline-none focus-visible:border-[#e10600]"
          onChange={(event) => patch({ customInstructions: event.target.value })}
        />
        <ErrorLine code={errors.customInstructions} errors={copy.errors} />
      </Field>
      <Field label={copy.agentStep.slot}>
        <select
          className={selectClass}
          value={agent.slotMinutes}
          onChange={(event) => patch({ slotMinutes: Number(event.target.value) })}
        >
          {[...new Set<number>([...BUSINESS_SLOT_PRESETS, agent.slotMinutes])].sort((a, b) => a - b).map((minutes) => (
            <option key={minutes} value={minutes}>
              {formatSlotPreset(minutes, {
                minutes: dict.agent.minutes,
                hour: dict.agent.slotHour,
                hours: dict.agent.slotHours,
                day: dict.agent.slotDay,
              })}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">{dict.agent.slotHint}</p>
        <ErrorLine code={errors.slotMinutes} errors={copy.errors} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={agent.enabled} onChange={(event) => patch({ enabled: event.target.checked })} />
        {copy.agentStep.enabled}
      </label>
    </div>
  );
}
