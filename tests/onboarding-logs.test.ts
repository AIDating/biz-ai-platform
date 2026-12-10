import { describe, expect, it } from "vitest";
import { failBoundary, retryBoundary, createBoundaryModel } from "@/lib/onboarding/boundary-state";
import {
  buildStepErrorEvent,
  failureFrom,
  parseLogEvent,
  parseLogQuery,
  serializeLogEvent,
  summarizeStoredLog,
  type OnboardingLogEvent,
  type StepSkipAllEvent,
  type StepSkipEvent,
} from "@/lib/onboarding/log-events";
import { REDACTED, redactForLog, summarizeForLog } from "@/lib/onboarding/redact";
import { ONBOARDING_ACTIONS, STEP_COMPONENT_PATHS } from "@/lib/onboarding/types";

const context = {
  occurredAt: "2026-12-10T12:00:00.000Z",
  correlationId: "cor_abc123abc123abc123",
  sessionKey: "ob_abc123abc123abc123ab",
  userId: "user_1",
  tenantId: "ten_1",
  stepId: "checkout" as const,
};

function submit(data: unknown): OnboardingLogEvent {
  return {
    ...context,
    type: "step.submit",
    severity: "info",
    action: ONBOARDING_ACTIONS.save,
    data,
  };
}

describe("log redaction", () => {
  it("removes passwords, tokens, api keys, cards, auth headers, and cookies", () => {
    const redacted = redactForLog({
      password: "hunter2",
      apiKey: "sk_live_51secretvalue",
      headers: {
        Authorization: "Bearer super-secret-token",
        Cookie: "redline_session=abc",
        "X-Api-Key": "pk_test_123456",
      },
      cardNumber: "4242 4242 4242 4242",
      note: "pay with 4242424242424242 please",
      businessName: "Salon Iris",
    });
    const json = JSON.stringify(redacted);
    expect(json).not.toContain("hunter2");
    expect(json).not.toContain("sk_live_51secretvalue");
    expect(json).not.toContain("super-secret-token");
    expect(json).not.toContain("redline_session");
    expect(json).not.toContain("pk_test_123456");
    expect(json).not.toContain("4242");
    expect(json).toContain("Salon Iris");
    expect(json).toContain(REDACTED);
  });

  it("caps oversized payloads", () => {
    const summary = summarizeForLog(Array.from({ length: 30 }, () => "a".repeat(2000)));
    expect(summary).toMatchObject({ truncated: true });
    expect(JSON.stringify(summary).length).toBeLessThan(2000);
  });
});

describe("log serialization", () => {
  it("keeps the event discriminant and strips secrets from submitted data", () => {
    const json = serializeLogEvent(
      submit({
        billingEmail: "ana@salon.example",
        password: "hunter2",
        token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMifQ.signature1",
      }),
    );
    expect(json).not.toContain("hunter2");
    expect(json).not.toContain("eyJhbGci");
    expect(json).toContain("ana@salon.example");
    const parsed = parseLogEvent(json);
    expect(parsed?.type).toBe("step.submit");
    if (parsed?.type === "step.submit") {
      expect(parsed.severity).toBe("info");
      expect(parsed.stepId).toBe("checkout");
    }
  });

  it("rejects an unknown event and keeps error fields an agent can search", () => {
    expect(parseLogEvent({ type: "step.unknown", severity: "info" })).toBeNull();
    const failure = failureFrom(Object.assign(new Error("render failed"), { code: "plan_step_failed" }), "at PlanStep");
    const event = buildStepErrorEvent({
      context,
      failure,
      componentPath: STEP_COMPONENT_PATHS.plan,
      action: ONBOARDING_ACTIONS.render,
      requestId: "req_abc123abc123abc123",
      stateSnapshot: { password: "hunter2", plan: { planId: "business" } },
    });
    expect(event).toMatchObject({
      type: "step.error",
      severity: "error",
      stepId: "checkout",
      componentPath: STEP_COMPONENT_PATHS.plan,
      action: ONBOARDING_ACTIONS.render,
      requestId: "req_abc123abc123abc123",
      errorCode: "plan_step_failed",
    });
    expect(JSON.stringify(event.stateSnapshot)).not.toContain("hunter2");
    const row = summarizeStoredLog({
      id: "log_1",
      createdAt: context.occurredAt,
      sessionKey: context.sessionKey,
      correlationId: context.correlationId,
      severity: event.severity,
      eventType: event.type,
      stepId: event.stepId,
      userId: context.userId,
      tenantId: context.tenantId,
      payloadJson: serializeLogEvent(event),
    });
    expect(row.errorCode).toBe("plan_step_failed");
    expect(row.componentPath).toBe(STEP_COMPONENT_PATHS.plan);
    expect(row.requestId).toBe("req_abc123abc123abc123");
  });

  it("keeps skip and skip-all events and refuses a skipped payment step", () => {
    const skip: StepSkipEvent = {
      ...context,
      type: "step.skip",
      severity: "info",
      stepId: "whatsapp",
      action: ONBOARDING_ACTIONS.skip,
      fromStepId: "whatsapp",
      toStepId: "phone",
      skippedAt: context.occurredAt,
      validation: "skipped",
    };
    const parsedSkip = parseLogEvent(serializeLogEvent(skip));
    expect(parsedSkip).toMatchObject({ type: "step.skip", fromStepId: "whatsapp", toStepId: "phone", validation: "skipped" });

    const skipAll: StepSkipAllEvent = {
      ...context,
      type: "step.skipAll",
      severity: "info",
      stepId: "business",
      action: ONBOARDING_ACTIONS.skipAll,
      fromStepId: "business",
      toStepId: "checkout",
      skippedStepIds: ["business", "catalog", "agent", "hours", "marketing", "website", "whatsapp", "phone"],
      skipAllAt: context.occurredAt,
      validation: "skipped",
    };
    const parsedAll = parseLogEvent(serializeLogEvent(skipAll));
    expect(parsedAll?.type).toBe("step.skipAll");
    if (parsedAll?.type === "step.skipAll") {
      expect(parsedAll.skippedStepIds).not.toContain("checkout");
      expect(parsedAll.skipAllAt).toBe(context.occurredAt);
    }
    const row = summarizeStoredLog({
      id: "log_skip",
      createdAt: context.occurredAt,
      sessionKey: context.sessionKey,
      correlationId: context.correlationId,
      severity: "info",
      eventType: "step.skipAll",
      stepId: "business",
      userId: context.userId,
      tenantId: context.tenantId,
      payloadJson: serializeLogEvent(skipAll),
    });
    expect(row.transition).toBe("skipAll");
    expect(row.action).toBe(ONBOARDING_ACTIONS.skipAll);
    expect(parseLogEvent({ ...skip, fromStepId: "checkout", stepId: "checkout" })).toBeNull();
    expect(parseLogEvent({ ...skipAll, skippedStepIds: ["business", "checkout"] })).toBeNull();
  });

  it("parses admin filters without opening a database", () => {
    expect(
      parseLogQuery({
        session: "ob_abc123abc123abc123ab",
        step: "website",
        severity: "error",
        limit: "500",
      }),
    ).toEqual({
      sessionKey: "ob_abc123abc123abc123ab",
      stepId: "website",
      severity: "error",
      limit: 100,
    });
    expect(parseLogQuery({ session: "redline_session=secret", step: "start", severity: "fatal" }).sessionKey).toBe("");
  });
});

describe("step boundary state", () => {
  it("isolates a failure, then retries without dropping the attempt count", () => {
    const failed = failBoundary(createBoundaryModel(), failureFrom(new Error("boom")));
    expect(failed.phase).toBe("failed");
    expect(failed.failure?.message).toBe("boom");
    const retried = retryBoundary(failed);
    expect(retried.phase).toBe("ready");
    expect(retried.failure).toBeNull();
    expect(retried.attempt).toBe(2);
  });
});
