import "server-only";
import { basePrisma } from "@/lib/db";
import { parseLogEvent, serializeLogEvent, type OnboardingLogEvent } from "@/lib/onboarding/log-events";

export async function persistOnboardingLogs(input: {
  tenantId: string;
  userId: string;
  events: OnboardingLogEvent[];
}): Promise<"database" | "local"> {
  if (!input.tenantId || input.events.length === 0) return "local";
  try {
    await basePrisma.onboardingLogEvent.createMany({
      data: input.events.map((event) => {
        const stamped: OnboardingLogEvent = { ...event, userId: input.userId, tenantId: input.tenantId };
        return {
          tenantId: input.tenantId,
          userId: input.userId,
          sessionKey: stamped.sessionKey,
          correlationId: stamped.correlationId,
          severity: stamped.severity,
          eventType: stamped.type,
          stepId: stamped.stepId,
          payloadJson: serializeLogEvent(stamped),
        };
      }),
    });
    return "database";
  } catch {
    return "local";
  }
}

export function takeLogEvents(input: unknown, limit = 20): OnboardingLogEvent[] {
  if (!Array.isArray(input)) return [];
  const events: OnboardingLogEvent[] = [];
  for (const item of input.slice(0, limit)) {
    const parsed = parseLogEvent(item);
    if (parsed) events.push(parsed);
  }
  return events;
}
