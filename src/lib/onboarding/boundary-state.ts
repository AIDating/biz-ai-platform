import type { StepFailure } from "@/lib/onboarding/log-events";

export type BoundaryModel = {
  phase: "ready" | "failed";
  attempt: number;
  failure: StepFailure | null;
};

export function createBoundaryModel(): BoundaryModel {
  return { phase: "ready", attempt: 1, failure: null };
}

export function failBoundary(model: BoundaryModel, failure: StepFailure): BoundaryModel {
  return { phase: "failed", attempt: model.attempt, failure };
}

/** Remounts only the failed step. The rest of the wizard stays mounted. */
export function retryBoundary(model: BoundaryModel): BoundaryModel {
  return { phase: "ready", attempt: model.attempt + 1, failure: null };
}
