import { parseFxSettings, serializeServices } from "@/lib/services";
import { decideDraftWrite, draftDataJson } from "@/lib/onboarding/persistence";
import type { PersistedOnboarding } from "@/lib/onboarding/persistence";
import { emptyOnboardingSkips, isStepSkipped } from "@/lib/onboarding/skips";
import type { OnboardingData, OnboardingSkips } from "@/lib/onboarding/types";

export type SetupErrorCode = "invalid_plan" | "stale" | "setup_failed";

export class OnboardingSetupError extends Error {
  readonly code: SetupErrorCode;
  readonly revision: number;

  constructor(code: SetupErrorCode, revision = 0) {
    super(code);
    this.name = "OnboardingSetupError";
    this.code = code;
    this.revision = revision;
  }
}

/** Plans the wizard may put on a checkout payload. This never writes the tenant plan. */
export function isSellablePlan(planId: string): planId is "business" | "premium" {
  return planId === "business" || planId === "premium";
}

/** Fields copied onto the business row. Plan and price are intentionally absent. */
export function tenantFieldsFromOnboarding(data: OnboardingData): { name: string } {
  return { name: data.business.businessName.trim() };
}

export function availabilityRows(tenantId: string, data: OnboardingData) {
  return data.hours.openings.map((opening) => ({
    tenantId,
    dayOfWeek: opening.dayOfWeek,
    enabled: opening.enabled,
    startMin: opening.startMin,
    endMin: opening.endMin,
  }));
}

export type CheckoutSetupDecision =
  | { ok: true; handoff: "prepare" }
  | { ok: false; errorCode: SetupErrorCode; handoff: null; revision: number };

/** A failed setup never produces a checkout handoff. */
export function checkoutResultFromSetup(error: unknown): CheckoutSetupDecision {
  if (!error) return { ok: true, handoff: "prepare" };
  if (error instanceof OnboardingSetupError) {
    return { ok: false, errorCode: error.code, handoff: null, revision: error.revision };
  }
  return { ok: false, errorCode: "setup_failed", handoff: null, revision: 0 };
}

type AgentRow = { servicesJson: string } | null;

export type OnboardingSetupTx = {
  agentProfile: {
    findFirst(args: { where: { tenantId: string } }): Promise<AgentRow>;
    updateMany(args: { where: { tenantId: string }; data: Record<string, unknown> }): Promise<unknown>;
  };
  availabilityRule: {
    deleteMany(args: { where: { tenantId: string } }): Promise<unknown>;
    createMany(args: { data: ReturnType<typeof availabilityRows> }): Promise<unknown>;
  };
  tenant: {
    update(args: { where: { id: string }; data: { name: string } }): Promise<unknown>;
  };
  integration: {
    updateMany(args: {
      where: { tenantId: string; channel: string };
      data: { enabled: boolean; configJson: string };
    }): Promise<unknown>;
  };
  onboardingDraft: {
    findUnique(args: { where: { tenantId: string }; select: { revision: true } }): Promise<{ revision: number } | null>;
    upsert(args: {
      where: { tenantId: string };
      create: Record<string, unknown>;
      update: Record<string, unknown>;
    }): Promise<unknown>;
  };
};

/**
 * All business writes for checkout, including the draft row.
 * Callers must run this inside one database transaction.
 * The tenant plan and monthly price are not part of the write.
 */
export async function applyOnboardingSetupWith(
  tx: OnboardingSetupTx,
  tenantId: string,
  data: OnboardingData,
  progress: PersistedOnboarding,
): Promise<number> {
  if (!isSellablePlan(data.plan.planId)) throw new OnboardingSetupError("invalid_plan", progress.revision);
  const existingDraft = await tx.onboardingDraft.findUnique({
    where: { tenantId },
    select: { revision: true },
  });
  const decision = decideDraftWrite({
    storedRevision: existingDraft ? existingDraft.revision : null,
    incomingRevision: progress.revision,
  });
  if (!decision.accept) throw new OnboardingSetupError("stale", decision.revision);

  const skips: OnboardingSkips = progress.skips ?? emptyOnboardingSkips();
  const existingAgent = await tx.agentProfile.findFirst({ where: { tenantId } });
  const fx = parseFxSettings(existingAgent?.servicesJson ?? "[]");
  const agentData: Record<string, unknown> = {};
  if (!isStepSkipped(skips, "business")) {
    agentData.businessName = data.business.businessName.trim();
    agentData.description = data.business.description.trim();
    agentData.timezone = data.business.timezone;
  }
  if (!isStepSkipped(skips, "agent")) {
    agentData.greeting = data.agent.greeting.trim();
    agentData.tone = data.agent.tone;
    agentData.customInstructions = data.agent.customInstructions;
    agentData.slotMinutes = data.agent.slotMinutes;
    agentData.enabled = data.agent.enabled;
  }
  if (!isStepSkipped(skips, "catalog")) {
    agentData.servicesJson = serializeServices(data.catalog.items, fx);
  }
  if (Object.keys(agentData).length > 0) {
    await tx.agentProfile.updateMany({ where: { tenantId }, data: agentData });
  }
  if (!isStepSkipped(skips, "hours")) {
    await tx.availabilityRule.deleteMany({ where: { tenantId } });
    await tx.availabilityRule.createMany({ data: availabilityRows(tenantId, data) });
  }
  if (!isStepSkipped(skips, "business")) {
    await tx.tenant.update({ where: { id: tenantId }, data: tenantFieldsFromOnboarding(data) });
  }
  if (!isStepSkipped(skips, "whatsapp")) {
    await tx.integration.updateMany({
      where: { tenantId, channel: "whatsapp" },
      data: {
        enabled: false,
        configJson: JSON.stringify({
          source: "onboarding",
          available: false,
          interested: data.whatsapp.interested === true,
          displayName: data.whatsapp.displayName.trim(),
          language: data.whatsapp.language,
        }),
      },
    });
  }
  if (!isStepSkipped(skips, "phone")) {
    await tx.integration.updateMany({
      where: { tenantId, channel: "phone" },
      data: {
        enabled: false,
        configJson: JSON.stringify({
          source: "onboarding",
          available: false,
          interested: data.phone.interested === true,
          forwardNumber: data.phone.forwardNumber.trim(),
          voice: data.phone.voice,
        }),
      },
    });
  }
  const draft = {
    tenantId,
    sessionKey: progress.sessionKey,
    correlationId: progress.correlationId,
    stepId: progress.stepId,
    furthestId: progress.furthestId,
    status: "ready_for_checkout",
    revision: decision.revision,
    dataJson: draftDataJson({ data: progress.data, skips }),
  };
  await tx.onboardingDraft.upsert({
    where: { tenantId },
    create: draft,
    update: {
      sessionKey: draft.sessionKey,
      correlationId: draft.correlationId,
      stepId: draft.stepId,
      furthestId: draft.furthestId,
      status: draft.status,
      revision: draft.revision,
      dataJson: draft.dataJson,
    },
  });
  return decision.revision;
}
