import "server-only";
import { normalizePlan } from "@/lib/billing";
import { basePrisma } from "@/lib/db";
import { parseServices } from "@/lib/services";
import { tenantDb } from "@/lib/tenant-db";
import { newCatalogItemId, seedOnboardingData } from "@/lib/onboarding/defaults";
import {
  createCorrelationId,
  createSessionKey,
  parsePersisted,
  type PersistedOnboarding,
} from "@/lib/onboarding/persistence";
import { emptyOnboardingSkips } from "@/lib/onboarding/skips";

export async function loadOnboardingProgress(tenantId: string): Promise<PersistedOnboarding | null> {
  try {
    const row = await basePrisma.onboardingDraft.findUnique({ where: { tenantId } });
    if (!row) return null;
    let data: unknown = {};
    try {
      data = JSON.parse(row.dataJson) as unknown;
    } catch {
      data = {};
    }
    const parsed = parsePersisted({
      version: 1,
      tenantId,
      revision: row.revision,
      sessionKey: row.sessionKey,
      correlationId: row.correlationId,
      stepId: row.stepId,
      furthestId: row.furthestId,
      status: row.status,
      data,
      updatedAt: row.updatedAt.toISOString(),
    });
    if (!parsed) return null;
    return {
      ...parsed,
      sessionKey: parsed.sessionKey || createSessionKey(),
      correlationId: parsed.correlationId || createCorrelationId(),
    };
  } catch {
    return null;
  }
}

export async function loadOnboardingSeed(input: {
  tenantId: string;
  ownerName: string;
  email: string;
}): Promise<PersistedOnboarding> {
  const db = tenantDb(input.tenantId);
  const [tenant, agent, rules] = await Promise.all([
    basePrisma.tenant.findUnique({
      where: { id: input.tenantId },
      select: { name: true, subscriptionPlan: true },
    }),
    db.agentProfile.findFirst(),
    db.availabilityRule.findMany({ orderBy: { dayOfWeek: "asc" } }),
  ]);
  const services = parseServices(agent?.servicesJson ?? "[]").map((item) => ({
    id: newCatalogItemId(),
    name: item.name,
    durationMin: item.durationMin,
    price: item.price,
    currency: item.currency,
    note: item.note,
  }));
  const data = seedOnboardingData({
    planId: normalizePlan(tenant?.subscriptionPlan),
    businessName: agent?.businessName || tenant?.name || "",
    description: agent?.description ?? "",
    greeting: agent?.greeting ?? "",
    tone: agent?.tone ?? "prietenos",
    customInstructions: agent?.customInstructions ?? "",
    slotMinutes: agent?.slotMinutes ?? 30,
    timezone: agent?.timezone ?? "Europe/Bucharest",
    enabled: agent?.enabled ?? true,
    ownerName: input.ownerName,
    email: input.email,
    items: services,
    openings: rules.map((rule) => ({
      dayOfWeek: rule.dayOfWeek,
      enabled: rule.enabled,
      startMin: rule.startMin,
      endMin: rule.endMin,
    })),
  });
  return {
    version: 1,
    tenantId: input.tenantId,
    revision: 0,
    sessionKey: createSessionKey(),
    correlationId: createCorrelationId(),
    stepId: "plan",
    furthestId: "plan",
    status: "draft",
    data,
    skips: emptyOnboardingSkips(),
    updatedAt: new Date(0).toISOString(),
  };
}
