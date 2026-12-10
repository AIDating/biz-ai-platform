import { NextResponse } from "next/server";
import { requirePlatformAdminApi } from "@/lib/admin-http";
import { basePrisma } from "@/lib/db";
import { parseLogQuery, summarizeStoredLog, type StoredLogRow } from "@/lib/onboarding/log-events";

export async function GET(request: Request) {
  const guard = await requirePlatformAdminApi();
  if (guard.response) return guard.response;

  const url = new URL(request.url);
  const query = parseLogQuery({
    session: url.searchParams.get("session"),
    step: url.searchParams.get("step"),
    severity: url.searchParams.get("severity"),
    limit: url.searchParams.get("limit"),
  });

  try {
    const rows = await basePrisma.onboardingLogEvent.findMany({
      where: {
        ...(query.sessionKey ? { sessionKey: query.sessionKey } : {}),
        ...(query.stepId ? { stepId: query.stepId } : {}),
        ...(query.severity ? { severity: query.severity } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: query.limit,
    });
    const events = rows.map((row) =>
      summarizeStoredLog({
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        sessionKey: row.sessionKey,
        correlationId: row.correlationId,
        severity: row.severity,
        eventType: row.eventType,
        stepId: row.stepId,
        userId: row.userId,
        tenantId: row.tenantId,
        payloadJson: row.payloadJson,
      } satisfies StoredLogRow),
    );
    return NextResponse.json({ storage: "database", events });
  } catch {
    return NextResponse.json({ storage: "unavailable", events: [] });
  }
}
