import { summarizeForLog } from "@/lib/onboarding/redact";
import { isSkippableStep, type SkippableStepId } from "@/lib/onboarding/skips";
import {
  isOnboardingStepId,
  type OnboardingActionName,
  type OnboardingStepId,
} from "@/lib/onboarding/types";

export const LOG_SEVERITIES = ["debug", "info", "warn", "error"] as const;
export type LogSeverity = (typeof LOG_SEVERITIES)[number];

export const LOG_EVENT_TYPES = [
  "step.transition",
  "step.validation",
  "step.submit",
  "step.skip",
  "step.skipAll",
  "api.request",
  "api.response",
  "step.error",
] as const;

export type LogEventType = (typeof LOG_EVENT_TYPES)[number];

export type LogTransition = "next" | "back" | "goto" | "retry" | "reset" | "hydrate";
export type ValidationOutcome = "passed" | "failed" | "skipped";

type LogContext = {
  occurredAt: string;
  correlationId: string;
  sessionKey: string;
  userId: string;
  tenantId: string;
  stepId: OnboardingStepId | "";
};

export type StepTransitionEvent = LogContext & {
  type: "step.transition";
  severity: "info";
  transition: LogTransition;
  fromStepId: OnboardingStepId | "";
  toStepId: OnboardingStepId;
  validation: ValidationOutcome;
};

export type StepValidationEvent = LogContext & {
  type: "step.validation";
  severity: "info" | "warn";
  validation: "passed" | "failed";
  fieldErrors: Record<string, string>;
};

export type StepSubmitEvent = LogContext & {
  type: "step.submit";
  severity: "info";
  action: string;
  data: unknown;
};

export type ApiRequestEvent = LogContext & {
  type: "api.request";
  severity: "info";
  action: string;
  requestId: string;
  method: "POST";
  path: string;
  bodySummary: unknown;
};

export type ApiResponseEvent = LogContext & {
  type: "api.response";
  severity: "info" | "warn" | "error";
  action: string;
  requestId: string;
  status: number;
  durationMs: number;
  bodySummary: unknown;
  errorCode: string;
};

export type StepErrorEvent = LogContext & {
  type: "step.error";
  severity: "error";
  componentPath: string;
  action: string;
  requestId: string;
  errorCode: string;
  message: string;
  stack: string;
  componentStack: string;
  stateSnapshot: unknown;
};

export type StepSkipEvent = LogContext & {
  type: "step.skip";
  severity: "info";
  action: string;
  fromStepId: SkippableStepId;
  toStepId: OnboardingStepId;
  skippedAt: string;
  validation: "skipped";
};

export type StepSkipAllEvent = LogContext & {
  type: "step.skipAll";
  severity: "info";
  action: string;
  fromStepId: SkippableStepId;
  toStepId: "checkout";
  skippedStepIds: SkippableStepId[];
  skipAllAt: string;
  validation: "skipped";
};

export type OnboardingLogEvent =
  | StepTransitionEvent
  | StepValidationEvent
  | StepSubmitEvent
  | StepSkipEvent
  | StepSkipAllEvent
  | ApiRequestEvent
  | ApiResponseEvent
  | StepErrorEvent;

const SEVERITY_FOR_TYPE: Record<LogEventType, readonly LogSeverity[]> = {
  "step.transition": ["info"],
  "step.validation": ["info", "warn"],
  "step.submit": ["info"],
  "step.skip": ["info"],
  "step.skipAll": ["info"],
  "api.request": ["info"],
  "api.response": ["info", "warn", "error"],
  "step.error": ["error"],
};

const TRANSITIONS = new Set<LogTransition>(["next", "back", "goto", "retry", "reset", "hydrate"]);
const OUTCOMES = new Set<ValidationOutcome>(["passed", "failed", "skipped"]);

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function stepOrEmpty(value: unknown): OnboardingStepId | "" {
  return typeof value === "string" && (value === "" || isOnboardingStepId(value)) ? value : "";
}

function context(record: Record<string, unknown>): LogContext | null {
  const correlationId = text(record.correlationId, 80);
  const sessionKey = text(record.sessionKey, 80);
  if (!correlationId.startsWith("cor_") || !sessionKey.startsWith("ob_")) return null;
  const occurredAt = text(record.occurredAt, 40);
  if (Number.isNaN(Date.parse(occurredAt))) return null;
  return {
    occurredAt,
    correlationId,
    sessionKey,
    userId: text(record.userId, 80),
    tenantId: text(record.tenantId, 80),
    stepId: stepOrEmpty(record.stepId),
  };
}

function fieldErrorMap(value: unknown): Record<string, string> {
  const record = asRecord(value);
  if (!record) return {};
  const errors: Record<string, string> = {};
  for (const [key, entry] of Object.entries(record).slice(0, 40)) {
    if (typeof entry === "string") errors[key.slice(0, 80)] = entry.slice(0, 80);
  }
  return errors;
}

export function prepareLogEvent(event: OnboardingLogEvent): OnboardingLogEvent {
  switch (event.type) {
    case "step.transition":
      return event;
    case "step.validation":
      return { ...event, fieldErrors: fieldErrorMap(event.fieldErrors) };
    case "step.submit":
      return { ...event, action: event.action.slice(0, 80), data: summarizeForLog(event.data) };
    case "step.skip":
      return { ...event, action: event.action.slice(0, 80), skippedAt: event.skippedAt.slice(0, 40) };
    case "step.skipAll":
      return {
        ...event,
        action: event.action.slice(0, 80),
        skipAllAt: event.skipAllAt.slice(0, 40),
        skippedStepIds: event.skippedStepIds.filter(isSkippableStep).slice(0, 9),
      };
    case "api.request":
      return {
        ...event,
        action: event.action.slice(0, 80),
        requestId: event.requestId.slice(0, 80),
        path: event.path.slice(0, 160),
        bodySummary: summarizeForLog(event.bodySummary),
      };
    case "api.response":
      return {
        ...event,
        action: event.action.slice(0, 80),
        requestId: event.requestId.slice(0, 80),
        errorCode: event.errorCode.slice(0, 80),
        durationMs: Math.max(0, Math.round(event.durationMs)),
        bodySummary: summarizeForLog(event.bodySummary),
      };
    case "step.error":
      return {
        ...event,
        componentPath: event.componentPath.slice(0, 180),
        action: event.action.slice(0, 80),
        requestId: event.requestId.slice(0, 80),
        errorCode: event.errorCode.slice(0, 80),
        message: String(summarizeForLog(event.message) ?? ""),
        stack: String(summarizeForLog(event.stack) ?? ""),
        componentStack: String(summarizeForLog(event.componentStack) ?? ""),
        stateSnapshot: summarizeForLog(event.stateSnapshot),
      };
  }
}

export function serializeLogEvent(event: OnboardingLogEvent): string {
  return JSON.stringify(prepareLogEvent(event));
}

export function parseLogEvent(raw: unknown): OnboardingLogEvent | null {
  let value = raw;
  if (typeof raw === "string") {
    if (raw.length > 20_000) return null;
    try {
      value = JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }
  const record = asRecord(value);
  if (!record || typeof record.type !== "string") return null;
  if (!(LOG_EVENT_TYPES as readonly string[]).includes(record.type)) return null;
  const type = record.type as LogEventType;
  if (typeof record.severity !== "string" || !SEVERITY_FOR_TYPE[type].includes(record.severity as LogSeverity)) {
    return null;
  }
  const base = context(record);
  if (!base) return null;

  if (type === "step.transition") {
    const transition = record.transition;
    const validation = record.validation;
    const toStepId = record.toStepId;
    if (typeof transition !== "string" || !TRANSITIONS.has(transition as LogTransition)) return null;
    if (typeof validation !== "string" || !OUTCOMES.has(validation as ValidationOutcome)) return null;
    if (typeof toStepId !== "string" || !isOnboardingStepId(toStepId)) return null;
    const fromStepId = stepOrEmpty(record.fromStepId);
    return {
      ...base,
      type,
      severity: "info",
      transition: transition as LogTransition,
      fromStepId,
      toStepId,
      validation: validation as ValidationOutcome,
    };
  }

  if (type === "step.validation") {
    const validation = record.validation === "passed" || record.validation === "failed" ? record.validation : null;
    if (!validation) return null;
    const severity = record.severity === "warn" ? "warn" : "info";
    return { ...base, type, severity, validation, fieldErrors: fieldErrorMap(record.fieldErrors) };
  }

  if (type === "step.submit") {
    return {
      ...base,
      type,
      severity: "info",
      action: text(record.action, 80),
      data: record.data ?? null,
    };
  }

  if (type === "step.skip") {
    const fromStepId = record.fromStepId;
    const toStepId = record.toStepId;
    const skippedAt = text(record.skippedAt, 40);
    if (typeof fromStepId !== "string" || !isOnboardingStepId(fromStepId) || !isSkippableStep(fromStepId)) return null;
    if (typeof toStepId !== "string" || !isOnboardingStepId(toStepId)) return null;
    if (Number.isNaN(Date.parse(skippedAt))) return null;
    return {
      ...base,
      type,
      severity: "info",
      action: text(record.action, 80),
      fromStepId,
      toStepId,
      skippedAt,
      validation: "skipped",
    };
  }

  if (type === "step.skipAll") {
    const fromStepId = record.fromStepId;
    const skippedAt = text(record.skipAllAt, 40);
    if (typeof fromStepId !== "string" || !isOnboardingStepId(fromStepId) || !isSkippableStep(fromStepId)) return null;
    if (record.toStepId !== "checkout") return null;
    if (Number.isNaN(Date.parse(skippedAt))) return null;
    if (!Array.isArray(record.skippedStepIds) || record.skippedStepIds.length === 0) return null;
    const skippedStepIds: SkippableStepId[] = [];
    for (const id of record.skippedStepIds) {
      if (typeof id !== "string" || !isOnboardingStepId(id) || !isSkippableStep(id)) return null;
      if (!skippedStepIds.includes(id)) skippedStepIds.push(id);
    }
    if (skippedStepIds.length === 0 || skippedStepIds.length > 9) return null;
    return {
      ...base,
      type,
      severity: "info",
      action: text(record.action, 80),
      fromStepId,
      toStepId: "checkout",
      skippedStepIds,
      skipAllAt: skippedAt,
      validation: "skipped",
    };
  }

  if (type === "api.request") {
    if (!text(record.requestId, 80)) return null;
    return {
      ...base,
      type,
      severity: "info",
      action: text(record.action, 80),
      requestId: text(record.requestId, 80),
      method: "POST",
      path: text(record.path, 160),
      bodySummary: record.bodySummary ?? null,
    };
  }

  if (type === "api.response") {
    if (!text(record.requestId, 80) || typeof record.status !== "number") return null;
    const severity = record.severity === "error" ? "error" : record.severity === "warn" ? "warn" : "info";
    return {
      ...base,
      type,
      severity,
      action: text(record.action, 80),
      requestId: text(record.requestId, 80),
      status: record.status,
      durationMs: typeof record.durationMs === "number" ? record.durationMs : 0,
      bodySummary: record.bodySummary ?? null,
      errorCode: text(record.errorCode, 80),
    };
  }

  if (!text(record.componentPath, 180) || !text(record.errorCode, 80) || !text(record.requestId, 80)) return null;
  return {
    ...base,
    type: "step.error",
    severity: "error",
    componentPath: text(record.componentPath, 180),
    action: text(record.action, 80),
    requestId: text(record.requestId, 80),
    errorCode: text(record.errorCode, 80),
    message: text(record.message, 500),
    stack: text(record.stack, 2000),
    componentStack: text(record.componentStack, 2000),
    stateSnapshot: record.stateSnapshot ?? null,
  };
}

export type StepFailure = {
  message: string;
  stack: string;
  componentStack: string;
  errorCode: string;
};

export function errorCodeFrom(error: unknown): string {
  if (error && typeof error === "object" && "code" in error && typeof error.code === "string" && error.code.trim()) {
    return error.code.trim().slice(0, 80);
  }
  if (error instanceof Error && error.name && error.name !== "Error") return error.name.slice(0, 80);
  return "step_render_failed";
}

export function failureFrom(error: unknown, componentStack = ""): StepFailure {
  const message = error instanceof Error ? error.message : "unknown_error";
  const stack = error instanceof Error ? (error.stack ?? "") : "";
  return {
    message: message.slice(0, 500),
    stack: stack.slice(0, 2000),
    componentStack: componentStack.slice(0, 2000),
    errorCode: errorCodeFrom(error),
  };
}

export function buildStepErrorEvent(input: {
  context: LogContext;
  failure: StepFailure;
  componentPath: string;
  action: OnboardingActionName | string;
  requestId: string;
  stateSnapshot: unknown;
}): StepErrorEvent {
  return prepareLogEvent({
    ...input.context,
    type: "step.error",
    severity: "error",
    stepId: input.context.stepId,
    componentPath: input.componentPath,
    action: input.action,
    requestId: input.requestId,
    errorCode: input.failure.errorCode,
    message: input.failure.message,
    stack: input.failure.stack,
    componentStack: input.failure.componentStack,
    stateSnapshot: input.stateSnapshot,
  }) as StepErrorEvent;
}

export type StoredLogRow = {
  id: string;
  createdAt: string;
  sessionKey: string;
  correlationId: string;
  severity: string;
  eventType: string;
  stepId: string;
  userId: string;
  tenantId: string;
  payloadJson: string;
};

export type LogRowSummary = {
  id: string;
  createdAt: string;
  sessionKey: string;
  correlationId: string;
  severity: string;
  eventType: string;
  stepId: string;
  userId: string;
  tenantId: string;
  action: string;
  requestId: string;
  errorCode: string;
  componentPath: string;
  validation: string;
  transition: string;
  detail: string;
};

export function summarizeStoredLog(row: StoredLogRow): LogRowSummary {
  const event = parseLogEvent(row.payloadJson);
  const record = event ?? null;
  return {
    id: row.id,
    createdAt: row.createdAt,
    sessionKey: row.sessionKey,
    correlationId: row.correlationId,
    severity: row.severity,
    eventType: row.eventType,
    stepId: row.stepId,
    userId: row.userId,
    tenantId: row.tenantId,
    action: record && "action" in record ? record.action : "",
    requestId: record && "requestId" in record ? record.requestId : "",
    errorCode: record && "errorCode" in record ? record.errorCode : "",
    componentPath: record && record.type === "step.error" ? record.componentPath : "",
    validation: record && "validation" in record ? record.validation : "",
    transition:
      record && record.type === "step.transition"
        ? record.transition
        : record?.type === "step.skip"
          ? "skip"
          : record?.type === "step.skipAll"
            ? "skipAll"
            : "",
    detail: row.payloadJson.slice(0, MAX_DETAIL),
  };
}

const MAX_DETAIL = 4000;

export type LogQuery = {
  sessionKey: string;
  stepId: OnboardingStepId | "";
  severity: LogSeverity | "";
  limit: number;
};

export function parseLogQuery(input: {
  session?: string | null;
  step?: string | null;
  severity?: string | null;
  limit?: string | null;
}): LogQuery {
  const sessionKey = (input.session ?? "").trim();
  const stepRaw = (input.step ?? "").trim();
  const severityRaw = (input.severity ?? "").trim();
  const limitRaw = Number(input.limit ?? "");
  return {
    sessionKey: /^ob_[A-Za-z0-9]{16,80}$/.test(sessionKey) ? sessionKey : "",
    stepId: isOnboardingStepId(stepRaw) ? stepRaw : "",
    severity: (LOG_SEVERITIES as readonly string[]).includes(severityRaw) ? (severityRaw as LogSeverity) : "",
    limit: Number.isFinite(limitRaw) ? Math.min(100, Math.max(1, Math.trunc(limitRaw))) : 50,
  };
}
