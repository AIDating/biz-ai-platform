import "server-only";
import { PLAN_MONTHLY_PENCE } from "@/lib/billing";
import { basePrisma } from "@/lib/db";
import { parseFxSettings, serializeServices } from "@/lib/services";
import { tenantDb } from "@/lib/tenant-db";
import type { OnboardingData } from "@/lib/onboarding/types";

/** Writes the validated setup onto the business. Does not mark a subscription active or paid. */
export async function applyOnboardingSetup(tenantId: string, data: OnboardingData) {
  const planId = data.plan.planId;
  if (planId !== "business" && planId !== "premium") return;
  const db = tenantDb(tenantId);
  const existing = await db.agentProfile.findFirst();
  const fx = parseFxSettings(existing?.servicesJson ?? "[]");
  await db.agentProfile.updateMany({
    where: {},
    data: {
      businessName: data.business.businessName.trim(),
      description: data.business.description.trim(),
      greeting: data.agent.greeting.trim(),
      tone: data.agent.tone,
      customInstructions: data.agent.customInstructions,
      slotMinutes: data.agent.slotMinutes,
      timezone: data.business.timezone,
      enabled: data.agent.enabled,
      servicesJson: serializeServices(data.catalog.items, fx),
    },
  });
  await db.availabilityRule.deleteMany({ where: {} });
  for (const opening of data.hours.openings) {
    await db.availabilityRule.create({
      data: {
        tenantId,
        dayOfWeek: opening.dayOfWeek,
        enabled: opening.enabled,
        startMin: opening.startMin,
        endMin: opening.endMin,
      },
    });
  }
  await basePrisma.tenant.update({
    where: { id: tenantId },
    data: {
      name: data.business.businessName.trim(),
      subscriptionPlan: planId,
      monthlyPricePence: PLAN_MONTHLY_PENCE[planId],
    },
  });
  await db.integration.updateMany({
    where: { channel: "whatsapp" },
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
  await db.integration.updateMany({
    where: { channel: "phone" },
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
