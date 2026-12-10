import "server-only";
import { basePrisma } from "@/lib/db";
import { applyOnboardingSetupWith, type OnboardingSetupTx } from "@/lib/onboarding/setup-write";
import type { PersistedOnboarding } from "@/lib/onboarding/persistence";
import type { OnboardingData } from "@/lib/onboarding/types";

/** Writes setup inside one transaction. Does not change the tenant plan or price. */
export async function applyOnboardingSetup(
  tenantId: string,
  data: OnboardingData,
  progress: PersistedOnboarding,
): Promise<number> {
  return basePrisma.$transaction((tx) =>
    applyOnboardingSetupWith(tx as unknown as OnboardingSetupTx, tenantId, data, progress),
  );
}
