"use client";

export function AiCommandBar({
  actions,
  disabled,
  onPick,
}: {
  actions: { id: string; label: string }[];
  disabled?: boolean;
  onPick: (label: string) => void;
}) {
  if (actions.length === 0) return null;
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          disabled={disabled}
          onClick={() => onPick(action.label)}
          className="shrink-0 rounded-full border border-white/12 bg-white/5 px-3 py-1 text-xs text-foreground hover:border-[#e10600]/50 disabled:opacity-50"
        >
          {action.label}
        </button>
      ))}
    </div>
  );
}
