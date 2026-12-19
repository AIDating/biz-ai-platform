"use client";

import type { OwnerQuickPrompt } from "@/lib/owner-quick-prompts";

export function AiCommandBar({
  prompts,
  label,
  disabled,
  onPick,
}: {
  prompts: OwnerQuickPrompt[];
  label: string;
  disabled?: boolean;
  onPick: (message: string) => void;
}) {
  if (prompts.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label={label}>
      {prompts.map((prompt) => (
        <button
          key={prompt.id}
          type="button"
          disabled={disabled}
          onClick={() => onPick(prompt.message)}
          className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-[11px] font-medium tracking-wide text-[#e8edf7] uppercase hover:border-[#e10600] hover:text-white disabled:opacity-50"
        >
          {prompt.label}
        </button>
      ))}
    </div>
  );
}
