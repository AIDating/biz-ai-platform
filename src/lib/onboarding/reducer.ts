import { defaultOnboardingData } from "@/lib/onboarding/defaults";
import {
  isOnboardingStepId,
  laterStep,
  nextStepId,
  previousStepId,
  stepIndex,
  type FieldErrors,
  type OnboardingData,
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
  | { type: "markReady" }
  | { type: "resetSection"; section: keyof OnboardingData };

export function createOnboardingState(partial?: Partial<OnboardingState>): OnboardingState {
  return {
    stepId: partial?.stepId ?? "plan",
    furthestId: partial?.furthestId ?? partial?.stepId ?? "plan",
    data: partial?.data ?? defaultOnboardingData(),
    errors: partial?.errors ?? {},
    status: partial?.status ?? "draft",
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
      };
    }
    case "patch":
      return {
        ...state,
        status: "draft",
        data: { ...state.data, [action.section]: action.value },
      };
    case "resetSection":
      return {
        ...state,
        status: "draft",
        errors: {},
        data: { ...state.data, [action.section]: defaultOnboardingData()[action.section] },
      };
    case "setErrors":
      return { ...state, errors: action.errors };
    case "next": {
      const stepId = nextStepId(state.stepId);
      if (!stepId) return { ...state, errors: {} };
      return {
        ...state,
        stepId,
        furthestId: laterStep(state.furthestId, stepId),
        errors: {},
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
