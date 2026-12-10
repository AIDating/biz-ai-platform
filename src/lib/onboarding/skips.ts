import {
  isOnboardingStepId,
  laterStep,
  nextStepId,
  ONBOARDING_STEP_IDS,
  stepIndex,
  type OnboardingSkips,
  type OnboardingStatus,
  type OnboardingStepId,
  type SkippableStepId,
} from "@/lib/onboarding/types";

export type { OnboardingSkips, SkippableStepId };

export function emptyOnboardingSkips(): OnboardingSkips {
  return { steps: {}, skipAllAt: null };
}

export function isSkippableStep(stepId: OnboardingStepId): stepId is SkippableStepId {
  return stepId !== "checkout";
}

export function isStepSkipped(skips: OnboardingSkips, stepId: OnboardingStepId): boolean {
  if (!isSkippableStep(stepId)) return false;
  return typeof skips.steps[stepId] === "string";
}

/**
 * The wizard is finished only after checkout is prepared.
 * A draft with every earlier step skipped is still incomplete.
 */
export function wizardFinished(status: OnboardingStatus): boolean {
  return status === "ready_for_checkout";
}

/** Signed-in app routes stay open while onboarding is incomplete, including after skip-all. */
export function onboardingBlocksApp(): boolean {
  return false;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function isoOrNull(value: unknown): string | null {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) return null;
  return new Date(value).toISOString();
}

export function normalizeOnboardingSkips(value: unknown): OnboardingSkips {
  const record = asRecord(value);
  if (!record) return emptyOnboardingSkips();
  const stepsIn = asRecord(record.steps) ?? {};
  const steps: OnboardingSkips["steps"] = {};
  for (const [key, raw] of Object.entries(stepsIn)) {
    if (!isOnboardingStepId(key) || !isSkippableStep(key)) continue;
    const when = isoOrNull(raw);
    if (!when) continue;
    steps[key] = when;
  }
  return { steps, skipAllAt: isoOrNull(record.skipAllAt) };
}

export function withStepSkipped(skips: OnboardingSkips, stepId: OnboardingStepId, at: string): OnboardingSkips {
  if (!isSkippableStep(stepId)) return skips;
  const when = isoOrNull(at);
  if (!when) return skips;
  return { ...skips, steps: { ...skips.steps, [stepId]: when } };
}

export function withoutStepSkipped(skips: OnboardingSkips, stepId: OnboardingStepId): OnboardingSkips {
  if (!isSkippableStep(stepId) || !skips.steps[stepId]) return skips;
  const steps = { ...skips.steps };
  delete steps[stepId];
  return { ...skips, steps };
}

/** Skippable steps at or after `stepId`. Empty on checkout. */
export function remainingSkippableSteps(stepId: OnboardingStepId): SkippableStepId[] {
  const start = stepIndex(stepId);
  return ONBOARDING_STEP_IDS.filter((id, index): id is SkippableStepId => index >= start && isSkippableStep(id));
}

export type SkipMove = {
  stepId: OnboardingStepId;
  furthestId: OnboardingStepId;
  skips: OnboardingSkips;
};

/** Mark the current step skipped and move one step forward. Checkout returns null. */
export function skipCurrentStep(
  input: { stepId: OnboardingStepId; furthestId: OnboardingStepId; skips: OnboardingSkips },
  at: string,
): SkipMove | null {
  if (!isSkippableStep(input.stepId)) return null;
  const stepId = nextStepId(input.stepId);
  if (!stepId) return null;
  const skips = withStepSkipped(input.skips, input.stepId, at);
  if (!skips.steps[input.stepId]) return null;
  return {
    stepId,
    furthestId: laterStep(input.furthestId, stepId),
    skips,
  };
}

/**
 * Mark every remaining skippable step and move to checkout.
 * Returns null on checkout so payment cannot be skipped.
 * Status is left to the caller and must stay a draft.
 */
export function skipAllRemainingSteps(
  input: { stepId: OnboardingStepId; furthestId: OnboardingStepId; skips: OnboardingSkips },
  at: string,
): (SkipMove & { skippedStepIds: SkippableStepId[] }) | null {
  const skippedStepIds = remainingSkippableSteps(input.stepId);
  const when = isoOrNull(at);
  if (skippedStepIds.length === 0 || !when) return null;
  let skips = input.skips;
  for (const stepId of skippedStepIds) {
    skips = withStepSkipped(skips, stepId, when);
  }
  return {
    stepId: "checkout",
    furthestId: laterStep(input.furthestId, "checkout"),
    skips: { ...skips, skipAllAt: when },
    skippedStepIds,
  };
}
