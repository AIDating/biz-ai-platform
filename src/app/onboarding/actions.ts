"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { basePrisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { applyOnboardingSetup } from "@/lib/onboarding/apply";
import {
  buildCheckoutPayload,
  prepareCheckoutHandoff,
  type CheckoutHandoffResult,
} from "@/lib/onboarding/checkout";
import type { ApiRequestEvent, ApiResponseEvent } from "@/lib/onboarding/log-events";
import { persistOnboardingLogs, takeLogEvents } from "@/lib/onboarding/log-store";
import { createRequestId, decideDraftWrite, draftDataJson, parsePersisted, type PersistedOnboarding } from "@/lib/onboarding/persistence";
import { checkoutResultFromSetup, isSellablePlan } from "@/lib/onboarding/setup-write";
import { validateAll } from "@/lib/onboarding/schemas";
import { ONBOARDING_ACTIONS, type FieldErrors, type OnboardingStepId } from "@/lib/onboarding/types";

export type SaveOnboardingResult = {
  stored: "database" | "local";
  requestId: string;
  revision: number;
  stale: boolean;
};

export type PrepareCheckoutResult =
  | {
      ok: false;
      errors: FieldErrors;
      stepId?: OnboardingStepId;
      stored: "local";
      requestId: string;
      errorCode: string;
      revision: number;
    }
  | { ok: true; handoff: CheckoutHandoffResult; stored: "database"; requestId: string; revision: number };

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readEnvelope(input: unknown): { progress: PersistedOnboarding | null; requestId: string } {
  const record = asRecord(input);
  const requestRaw = record?.requestId;
  const requestId =
    typeof requestRaw === "string" && requestRaw.startsWith("req_") ? requestRaw.slice(0, 80) : createRequestId();
  const body = record && "progress" in record ? record.progress : input;
  return { progress: parsePersisted(body), requestId };
}

function requestEvent(input: {
  progress: PersistedOnboarding | null;
  requestId: string;
  action: string;
  path: string;
  body: unknown;
}): ApiRequestEvent {
  return {
    type: "api.request",
    severity: "info",
    occurredAt: new Date().toISOString(),
    correlationId: input.progress?.correlationId || "cor_server000000000000",
    sessionKey: input.progress?.sessionKey || "ob_server00000000000000",
    userId: "",
    tenantId: "",
    stepId: input.progress?.stepId ?? "",
    action: input.action,
    requestId: input.requestId,
    method: "POST",
    path: input.path,
    bodySummary: input.body,
  };
}

function responseEvent(input: {
  request: ApiRequestEvent;
  status: number;
  started: number;
  body: unknown;
  errorCode: string;
}): ApiResponseEvent {
  const severity = input.status >= 500 ? "error" : input.status >= 400 ? "warn" : "info";
  return {
    type: "api.response",
    severity,
    occurredAt: new Date().toISOString(),
    correlationId: input.request.correlationId,
    sessionKey: input.request.sessionKey,
    userId: "",
    tenantId: "",
    stepId: input.request.stepId,
    action: input.request.action,
    requestId: input.request.requestId,
    status: input.status,
    durationMs: Date.now() - input.started,
    bodySummary: input.body,
    errorCode: input.errorCode,
  };
}

async function saveDraft(tenantId: string, progress: PersistedOnboarding): Promise<{ stale: boolean; revision: number }> {
  return basePrisma.$transaction(async (tx) => {
    const existing = await tx.onboardingDraft.findUnique({
      where: { tenantId },
      select: { revision: true },
    });
    const decision = decideDraftWrite({
      storedRevision: existing ? existing.revision : null,
      incomingRevision: progress.revision,
    });
    if (!decision.accept) return { stale: true, revision: decision.revision };
    const data = {
      sessionKey: progress.sessionKey,
      correlationId: progress.correlationId,
      stepId: progress.stepId,
      furthestId: progress.furthestId,
      status: progress.status,
      revision: decision.revision,
      dataJson: draftDataJson(progress),
    };
    await tx.onboardingDraft.upsert({
      where: { tenantId },
      create: { tenantId, ...data },
      update: data,
    });
    return { stale: false, revision: decision.revision };
  });
}

export async function saveOnboardingAction(input: unknown): Promise<SaveOnboardingResult> {
  const user = await requireUser();
  const { progress, requestId } = readEnvelope(input);
  const started = Date.now();
  const request = requestEvent({
    progress,
    requestId,
    action: ONBOARDING_ACTIONS.save,
    path: "/onboarding",
    body: progress,
  });
  if (!user.tenantId || !progress?.sessionKey || progress.tenantId !== user.tenantId) {
    if (user.tenantId) {
      await persistOnboardingLogs({
        tenantId: user.tenantId,
        userId: user.id,
        events: [request, responseEvent({ request, status: 400, started, body: { error: "invalid_progress" }, errorCode: "invalid_progress" })],
      });
    }
    return { stored: "local", requestId, revision: progress?.revision ?? 0, stale: false };
  }
  if (!rateLimit(`onboarding-save:${user.id}`, 30, 60_000).ok) {
    await persistOnboardingLogs({
      tenantId: user.tenantId,
      userId: user.id,
      events: [request, responseEvent({ request, status: 429, started, body: { error: "rate" }, errorCode: "rate" })],
    });
    return { stored: "local", requestId, revision: progress.revision, stale: false };
  }
  try {
    const saved = await saveDraft(user.tenantId, progress);
    await persistOnboardingLogs({
      tenantId: user.tenantId,
      userId: user.id,
      events: [
        request,
        responseEvent({
          request,
          status: saved.stale ? 409 : 200,
          started,
          body: { stored: saved.stale ? "local" : "database", revision: saved.revision, stale: saved.stale },
          errorCode: saved.stale ? "stale" : "",
        }),
      ],
    });
    return { stored: saved.stale ? "local" : "database", requestId, revision: saved.revision, stale: saved.stale };
  } catch {
    await persistOnboardingLogs({
      tenantId: user.tenantId,
      userId: user.id,
      events: [request, responseEvent({ request, status: 503, started, body: { stored: "local" }, errorCode: "draft_unavailable" })],
    });
    return { stored: "local", requestId, revision: progress.revision, stale: false };
  }
}

export async function appendOnboardingLogsAction(input: unknown): Promise<{ stored: "database" | "local"; accepted: number }> {
  const user = await requireUser();
  if (!user.tenantId) return { stored: "local", accepted: 0 };
  if (!rateLimit(`onboarding-log:${user.id}`, 40, 60_000).ok) return { stored: "local", accepted: 0 };
  const events = takeLogEvents(input, 20).filter((event) => event.sessionKey.startsWith("ob_"));
  const stored = await persistOnboardingLogs({ tenantId: user.tenantId, userId: user.id, events });
  return { stored, accepted: stored === "database" ? events.length : 0 };
}

export async function prepareCheckoutAction(input: unknown): Promise<PrepareCheckoutResult> {
  const user = await requireUser();
  const { progress, requestId } = readEnvelope(input);
  const started = Date.now();
  const request = requestEvent({
    progress,
    requestId,
    action: ONBOARDING_ACTIONS.checkout,
    path: "/onboarding",
    body: progress?.data ?? null,
  });
  if (!user.tenantId || !progress || progress.tenantId !== user.tenantId) {
    return { ok: false, errors: { _: "required" }, errorCode: "invalid_progress", stored: "local", requestId, revision: progress?.revision ?? 0 };
  }
  if (!isSellablePlan(progress.data.plan.planId)) {
    return {
      ok: false,
      errors: { planId: "invalid_plan" },
      stepId: "plan",
      errorCode: "invalid_plan",
      stored: "local",
      requestId,
      revision: progress.revision,
    };
  }
  if (!rateLimit(`onboarding-checkout:${user.id}`, 10, 60_000).ok) {
    await persistOnboardingLogs({
      tenantId: user.tenantId,
      userId: user.id,
      events: [request, responseEvent({ request, status: 429, started, body: { error: "rate" }, errorCode: "rate" })],
    });
    return { ok: false, errors: { _: "required" }, errorCode: "rate", stored: "local", requestId, revision: progress.revision };
  }
  const valid = validateAll(progress.data, progress.skips);
  if (!valid.ok) {
    await persistOnboardingLogs({
      tenantId: user.tenantId,
      userId: user.id,
      events: [
        request,
        responseEvent({
          request,
          status: 422,
          started,
          body: { stepId: valid.stepId, errors: valid.errors },
          errorCode: "validation_failed",
        }),
      ],
    });
    return {
      ok: false,
      errors: valid.errors,
      stepId: valid.stepId,
      errorCode: "validation_failed",
      stored: "local",
      requestId,
      revision: progress.revision,
    };
  }
  const payload = buildCheckoutPayload({ tenantId: user.tenantId, data: progress.data, skips: progress.skips });
  if (!payload) {
    return { ok: false, errors: { _: "required" }, errorCode: "invalid_plan", stored: "local", requestId, revision: progress.revision };
  }
  const ready: PersistedOnboarding = { ...progress, tenantId: user.tenantId, status: "ready_for_checkout" };
  let setupError: unknown = null;
  let revision = progress.revision;
  try {
    revision = await applyOnboardingSetup(user.tenantId, progress.data, ready);
  } catch (error) {
    setupError = error;
  }
  const decision = checkoutResultFromSetup(setupError);
  if (!decision.ok) {
    const nextRevision = decision.errorCode === "stale" ? decision.revision : progress.revision;
    await persistOnboardingLogs({
      tenantId: user.tenantId,
      userId: user.id,
      events: [
        request,
        responseEvent({
          request,
          status: 503,
          started,
          body: { errorCode: decision.errorCode },
          errorCode: decision.errorCode,
        }),
      ],
    });
    return {
      ok: false,
      errors: { _: decision.errorCode },
      errorCode: decision.errorCode,
      stored: "local",
      requestId,
      revision: nextRevision,
    };
  }
  const handoff = await prepareCheckoutHandoff(payload);
  await persistOnboardingLogs({
    tenantId: user.tenantId,
    userId: user.id,
    events: [
      request,
      responseEvent({
        request,
        status: 200,
        started,
        body: { status: handoff.status, label: handoff.label, planId: handoff.payload.planId, amountPence: handoff.payload.amountPence },
        errorCode: "",
      }),
    ],
  });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/agent");
  revalidatePath("/onboarding");
  return { ok: true, handoff, stored: "database", requestId, revision };
}
