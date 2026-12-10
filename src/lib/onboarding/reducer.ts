import { defaultOnboardingData } from "@/lib/onboarding/defaults";
import {
  emptyOnboardingSkips,
  normalizeOnboardingSkips,
  skipAllRemainingSteps,
  skipCurrentStep,
  withoutStepSkipped,
} from "@/lib/onboarding/skips";
import {
  isOnboardingStepId,
  laterStep,
  nextStepId,
  previousStepId,
  stepIndex,
  type FieldErrors,
  type OnboardingData,
  type OnboardingSkips,
  type OnboardingState,
  type OnboardingStatus,
  type OnboardingStepId,
} from "@/lib/onboarding/types";

export type OnboardingAction =
  | {
      type: "hydrate";
      stepId: OnboardingStepId;
      furthestId: OnboardingStepId;
      data: OnboardingData;
      status: OnboardingStatus;
      skips?: OnboardingSkips;
    }
  | {
      type: "patch";
      section: keyof OnboardingData;
      value: OnboardingData[keyof OnboardingData];
    }
  | { type: "setErrors"; errors: FieldErrors }
  | { type: "next" }
  | { type: "back" }
  | { type: "goto"; stepId: OnboardingStepId }
  | { type: "skip"; at: string }
  | { type: "skipAll"; at: string }
  | { type: "markReady" }
  | { type: "resetSection"; section: keyof OnboardingData };

export function createOnboardingState(partial?: Partial<OnboardingState>): OnboardingState {
  return {
    stepId: partial?.stepId ?? "plan",
    furthestId: partial?.furthestId ?? partial?.stepId ?? "plan",
    data: partial?.data ?? defaultOnboardingData(),
    errors: partial?.errors ?? {},
    status: partial?.status ?? "draft",
    skips: partial?.skips ? normalizeOnboardingSkips(partial.skips) : emptyOnboardingSkips(),
  };
}

export function onboardingReducer(state: OnboardingState, action: OnboardingAction): OnboardingState {
  switch (action.type) {
    case "hydrate": {
      const stepId = isOnboardingStepId(action.stepId) ? action.stepId : "plan";
      const furthestId = laterStep(stepId, isOnboardingStepId(action.furthestId) ? action.furthestId : stepId);
      return {
        stepId,
        furthestId,
        data: action.data,
        errors: {},
        status: action.status === "ready_for_checkout" ? "ready_for_checkout" : "draft",
        skips: normalizeOnboardingSkips(action.skips),
      };
    }
    case "patch":
      return {
        ...state,
        status: "draft",
        skips: withoutStepSkipped(state.skips, action.section),
        data: { ...state.data, [action.section]: action.value },
      };
    case "resetSection":
      return {
        ...state,
        status: "draft",
        errors: {},
        skips: withoutStepSkipped(state.skips, action.section),
        data: { ...state.data, [action.section]: defaultOnboardingData()[action.section] },
      };
    case "setErrors":
      return { ...state, errors: action.errors };
    case "next": {
      const skips = withoutStepSkipped(state.skips, state.stepId);
      const stepId = nextStepId(state.stepId);
      if (!stepId) return { ...state, errors: {}, skips };
      return {
        ...state,
        stepId,
        furthestId: laterStep(state.furthestId, stepId),
        errors: {},
        skips,
      };
    }
    case "skip": {
      const move = skipCurrentStep(state, action.at);
      if (!move) return state;
      return { ...state, ...move, errors: {}, status: "draft" };
    }
    case "skipAll": {
      const move = skipAllRemainingSteps(state, action.at);
      if (!move) return state;
      return {
        ...state,
        stepId: move.stepId,
        furthestId: move.furthestId,
        skips: move.skips,
        errors: {},
        status: "draft",
      };
    }
    case "back": {
      const stepId = previousStepId(state.stepId);
      if (!stepId) return state;
      return { ...state, stepId, errors: {} };
    }
    case "goto": {
      if (stepIndex(action.stepId) > stepIndex(state.stepId)) return state;
      return { ...state, stepId: action.stepId, errors: {} };
    }
    case "markReady":
      return { ...state, status: "ready_for_checkout", errors: {} };
    default:
      return state;
  }
}
