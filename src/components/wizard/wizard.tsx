"use client";

import { cn } from "@/lib/cn";

export type WizardStep = {
  id: string;
  label: string;
  description: string;
  badge?: string;
  skippedLabel?: string;
};

export function Wizard({
  steps,
  currentId,
  onSelect,
  canSelect,
  children,
  backLabel,
  nextLabel,
  onBack,
  onNext,
  showBack,
  pending,
  progressLabel,
  savedLabel,
  notice,
  skipLabel,
  onSkip,
  showSkip,
  skipAllLabel,
  onSkipAll,
  showSkipAll,
}: {
  steps: readonly WizardStep[];
  currentId: string;
  onSelect: (id: string) => void;
  canSelect: (id: string) => boolean;
  children: React.ReactNode;
  backLabel: string;
  nextLabel: string;
  onBack: () => void;
  onNext: () => void;
  showBack: boolean;
  pending?: boolean;
  progressLabel: string;
  savedLabel?: string;
  notice?: string;
  skipLabel?: string;
  onSkip?: () => void;
  showSkip?: boolean;
  skipAllLabel?: string;
  onSkipAll?: () => void;
  showSkipAll?: boolean;
}) {
  const currentIndex = Math.max(0, steps.findIndex((step) => step.id === currentId));
  const current = steps[currentIndex];
  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-medium tracking-[0.18em] text-[#e10600] uppercase">{progressLabel}</p>
        <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label={progressLabel}>
          {steps.map((step, index) => {
            const selected = step.id === currentId;
            const done = index < currentIndex;
            const enabled = canSelect(step.id);
            return (
              <li key={step.id}>
                <button
                  type="button"
                  disabled={!enabled}
                  aria-current={selected ? "step" : undefined}
                  onClick={() => onSelect(step.id)}
                  className={cn(
                    "flex h-full w-full flex-col items-start border px-2 py-2 text-left",
                    selected ? "border-[#e10600] bg-[#fff8f7]" : "border-[#ececec] bg-white",
                    !enabled && "cursor-default opacity-70",
                  )}
                >
                  <span className={cn("text-[11px] font-medium", done || selected ? "text-[#e10600]" : "text-muted-foreground")}>
                    {index + 1}
                    {step.badge ? ` · ${step.badge}` : ""}
                  </span>
                  <span className="text-sm font-medium">{step.label}</span>
                  {step.skippedLabel ? <span className="text-[11px] text-muted-foreground">{step.skippedLabel}</span> : null}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <section className="border border-[#ececec] border-t-2 border-t-[#E10600] bg-white p-5 sm:p-6">
        <h2 className="font-display text-3xl">{current?.label}</h2>
        {current?.description ? <p className="mt-2 text-sm text-muted-foreground">{current.description}</p> : null}
        {notice ? <p className="mt-3 text-sm text-muted-foreground">{notice}</p> : null}
        <div className="mt-6">{children}</div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-xs text-muted-foreground">{savedLabel}</div>
            {showSkipAll && onSkipAll && skipAllLabel ? (
              <button
                type="button"
                onClick={onSkipAll}
                disabled={pending}
                className="h-11 px-2 text-sm font-medium underline disabled:opacity-50"
              >
                {skipAllLabel}
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {showBack ? (
              <button
                type="button"
                onClick={onBack}
                className="h-11 border border-[#dedede] bg-white px-4 text-sm font-medium"
              >
                {backLabel}
              </button>
            ) : null}
            {showSkip && onSkip && skipLabel ? (
              <button
                type="button"
                onClick={onSkip}
                disabled={pending}
                className="h-11 border border-[#dedede] bg-white px-4 text-sm font-medium disabled:opacity-50"
              >
                {skipLabel}
              </button>
            ) : null}
            <button
              type="button"
              onClick={onNext}
              disabled={pending}
              className="h-11 bg-[#e10600] px-4 text-sm font-medium text-white disabled:opacity-50"
            >
              {nextLabel}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
