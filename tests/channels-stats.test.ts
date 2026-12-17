import { describe, expect, it } from "vitest";
import { basePrisma } from "@/lib/db";
import { readChannelStats } from "@/lib/channels/stats";
import { createTenant } from "./helpers";

describe("channel stats", () => {
  it("returns nulls before anything happened", async () => {
    const tenant = await createTenant("Stats Empty", { subscriptionPlan: "premium" });
    expect(await readChannelStats(tenant.id, "whatsapp")).toEqual({
      conversations: null,
      messages: null,
      contacts: null,
      campaigns: null,
    });
    expect((await readChannelStats(tenant.id, "phone")).total).toBeNull();
  });

  it("counts calls, replies and bookings for the phone channel", async () => {
    const tenant = await createTenant("Stats Phone", { subscriptionPlan: "premium" });
    await basePrisma.channelEvent.createMany({
      data: [
        { tenantId: tenant.id, channel: "phone", externalId: "CA1:1", kind: "call", status: "replied" },
        { tenantId: tenant.id, channel: "phone", externalId: "CA1:2", kind: "call", status: "replied" },
        { tenantId: tenant.id, channel: "phone", externalId: "CA2:1", kind: "call", status: "failed" },
        { tenantId: tenant.id, channel: "whatsapp", externalId: "wamid.other", kind: "message", status: "replied" },
      ],
    });
    const visitor = await basePrisma.visitor.create({
      data: { tenantId: tenant.id, anonKey: `anon-${tenant.id}`, name: "Apelant", phone: "+40700000000", source: "phone" },
    });
    const startsAt = new Date(Date.now() + 86_400_000);
    await basePrisma.appointment.create({
      data: {
        tenantId: tenant.id,
        visitorId: visitor.id,
        clientName: "Apelant",
        clientPhone: "+40700000000",
        service: "Diagnoză",
        startsAt,
        endsAt: new Date(startsAt.getTime() + 30 * 60_000),
        source: "phone",
      },
    });

    const stats = await readChannelStats(tenant.id, "phone");
    expect(stats.total).toBe("3");
    expect(stats.aiHandled).toBe("2");
    expect(stats.missed).toBe("1");
    expect(stats.autoResolution).toBe("67%");
    expect(stats.bookings).toBe("1");
    // Not measured yet, so the card stays a dash instead of a guess.
    expect(stats.avgDuration).toBeNull();
  });
});
