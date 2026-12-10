import type { Dictionary } from "@/i18n/ro";
import type { FieldErrors, OnboardingData } from "@/lib/onboarding/types";

export type StepProps = {
  data: OnboardingData;
  errors: FieldErrors;
  copy: Dictionary["onboarding"];
  dict: Dictionary;
  onPatch: <K extends keyof OnboardingData>(section: K, value: OnboardingData[K]) => void;
};
