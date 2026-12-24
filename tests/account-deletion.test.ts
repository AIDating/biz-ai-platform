import { randomBytes } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import {
  canSelfDeleteAccount,
  cancelTenantBillingBeforeDelete,
  createDefaultCancellationProvider,
  createStripeCancellationProvider,
  deleteOwnerAccount,
  internalBillingCancellationProvider,
  isProtectedDemoAccount,
  MAX_ACCOUNT_DELETE_PASSWORD_LENGTH,
  type SubscriptionCancellationProvider,
} from "@/lib/account-deletion";
import { basePrisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { createTenant } from "./helpers";

const PASSWORD = "OwnerDelete2026!";

async function createOwnerAccount(name: string, options?: { role?: string; email?: string }) {
  const tenant = await createTenant(name, { subscriptionPlan: "business" });
  await basePrisma.tenant.update({
    where: { id: tenant.id },
    data: { subscriptionStatus: "active", monthlyPricePence: 9900 },
  });
  const email = options?.email ?? `${name.toLowerCase()}-${randomBytes(3).toString("hex")}@example.test`;
  const user = await basePrisma.user.create({
    data: {
      tenantId: tenant.id,
      email,
      name: `${name} Owner`,
      passwordHash: await hashPassword(PASSWORD),
      role: options?.role ?? "owner",
    },
  });
  return { tenant, user, email };
}

async function seedTenantOwnedRows(tenantId: string, userId: string) {
  const visitor = await basePrisma.visitor.create({
    data: { tenantId, anonKey: `anon-${randomBytes(3).toString("hex")}`, name: "Client", source: "web_widget" },
  });
  const conversation = await basePrisma.conversation.create({
    data: { tenantId, visitorId: visitor.id, channel: "web_widget", status: "open" },
  });
  await basePrisma.message.create({
    data: { tenantId, conversationId: conversation.id, role: "visitor", content: "Hello" },
  });
  await basePrisma.lead.create({
    data: { tenantId, visitorId: visitor.id, name: "Client", source: "web_widget", status: "new" },
  });
  const worker = await basePrisma.worker.create({
    data: { tenantId, position: 1, role: "other" },
  });
  await basePrisma.workerHours.create({
    data: { tenantId, workerId: worker.id, dayOfWeek: 1, startMin: 540, endMin: 1020, enabled: true },
  });
  await basePrisma.appointment.create({
    data: {
      tenantId,
      visitorId: visitor.id,
      workerId: worker.id,
      clientName: "Client",
      startsAt: new Date("2026-12-21T10:00:00.000Z"),
      endsAt: new Date("2026-12-21T10:30:00.000Z"),
      status: "booked",
    },
  });
  await basePrisma.integration.create({
    data: { tenantId, channel: "whatsapp", enabled: false, configJson: "{}" },
  });
  await basePrisma.contentProposal.create({
    data: { tenantId, channel: "facebook", body: "Draft", status: "pending_approval" },
  });
  await basePrisma.aiVideoJob.create({
    data: { tenantId, mode: "text_to_video", prompt: "Salon", status: "submitted" },
  });
  await basePrisma.subscriptionPayment.create({
    data: {
      tenantId,
      plan: "business",
      amountPence: 9900,
      status: "succeeded",
      periodStart: new Date("2026-12-01T00:00:00.000Z"),
      periodEnd: new Date("2027-01-01T00:00:00.000Z"),
      invoiceRef: `INV-${randomBytes(3).toString("hex")}`,
    },
  });
  await basePrisma.onboardingDraft.create({
    data: { tenantId, stepId: "checkout", furthestId: "checkout", status: "draft" },
  });
  await basePrisma.onboardingLogEvent.create({
    data: {
      tenantId,
      userId,
      sessionKey: "sess",
      correlationId: "corr",
      severity: "info",
      eventType: "step",
      payloadJson: "{}",
    },
  });
  await basePrisma.channelEvent.create({
    data: { tenantId, channel: "whatsapp", externalId: `evt-${randomBytes(3).toString("hex")}` },
  });
  await basePrisma.session.create({
    data: {
      userId,
      tokenHash: `tok-${randomBytes(8).toString("hex")}`,
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
}

async function tenantGraphCounts(tenantId: string) {
  const [
    users,
    sessions,
    agents,
    hours,
    visitors,
    conversations,
    messages,
    leads,
    appointments,
    workers,
    workerHours,
    integrations,
    proposals,
    jobs,
    payments,
    drafts,
    logs,
    events,
  ] = await Promise.all([
    basePrisma.user.count({ where: { tenantId } }),
    basePrisma.session.count({ where: { user: { tenantId } } }),
    basePrisma.agentProfile.count({ where: { tenantId } }),
    basePrisma.availabilityRule.count({ where: { tenantId } }),
    basePrisma.visitor.count({ where: { tenantId } }),
    basePrisma.conversation.count({ where: { tenantId } }),
    basePrisma.message.count({ where: { tenantId } }),
    basePrisma.lead.count({ where: { tenantId } }),
    basePrisma.appointment.count({ where: { tenantId } }),
    basePrisma.worker.count({ where: { tenantId } }),
    basePrisma.workerHours.count({ where: { tenantId } }),
    basePrisma.integration.count({ where: { tenantId } }),
    basePrisma.contentProposal.count({ where: { tenantId } }),
    basePrisma.aiVideoJob.count({ where: { tenantId } }),
    basePrisma.subscriptionPayment.count({ where: { tenantId } }),
    basePrisma.onboardingDraft.count({ where: { tenantId } }),
    basePrisma.onboardingLogEvent.count({ where: { tenantId } }),
    basePrisma.channelEvent.count({ where: { tenantId } }),
  ]);
  return {
    users,
    sessions,
    agents,
    hours,
    visitors,
    conversations,
    messages,
    leads,
    appointments,
    workers,
    workerHours,
    integrations,
    proposals,
    jobs,
    payments,
    drafts,
    logs,
    events,
  };
}

describe("account deletion authorization", () => {
  it("allows a business owner with a tenant and rejects admins, workers, and empty tenants", () => {
    expect(
      canSelfDeleteAccount({ id: "u1", email: "owner@example.test", role: "owner", tenantId: "t1" }),
    ).toBe(true);
    expect(canSelfDeleteAccount(null)).toBe(false);
    expect(
      canSelfDeleteAccount({ id: "u2", email: "admin@redline.ro", role: "admin", tenantId: "t1" }),
    ).toBe(false);
    expect(
      canSelfDeleteAccount({ id: "u3", email: "staff@example.test", role: "worker", tenantId: "t1" }),
    ).toBe(false);
    expect(
      canSelfDeleteAccount({ id: "u4", email: "owner@example.test", role: "owner", tenantId: "" }),
    ).toBe(false);
  });

  it("protects the public seeded demo owners after NFC email normalization", () => {
    expect(isProtectedDemoAccount("  IRIS@salon-iris.ro ")).toBe(true);
    expect(isProtectedDemoAccount("radu@service-radu.ro")).toBe(true);
    expect(isProtectedDemoAccount("clinica@dentara\u0306-exemplu.ro")).toBe(true);
    expect(
      canSelfDeleteAccount({
        id: "demo",
        email: "clinica@dentară-exemplu.ro",
        role: "owner",
        tenantId: "t-demo",
      }),
    ).toBe(false);
  });
});

describe("account deletion service", () => {
  it("rejects a wrong password and leaves the account intact", async () => {
    const { tenant, user } = await createOwnerAccount("WrongPass");
    const cancel = vi.fn(internalBillingCancellationProvider.cancelTenantBilling);
    const result = await deleteOwnerAccount({
      userId: user.id,
      tenantId: tenant.id,
      password: "not-the-password",
      confirm: true,
      cancellationProvider: { cancelTenantBilling: cancel },
    });
    expect(result).toEqual({ ok: false, code: "invalid_password" });
    expect(cancel).not.toHaveBeenCalled();
    expect(await basePrisma.tenant.findUnique({ where: { id: tenant.id } })).not.toBeNull();
    expect(await basePrisma.user.findUnique({ where: { id: user.id } })).not.toBeNull();
  });

  it("verifies the password before opening the deletion transaction", async () => {
    const { tenant, user } = await createOwnerAccount("TxGuard");
    const cancel = vi.fn(internalBillingCancellationProvider.cancelTenantBilling);
    const result = await deleteOwnerAccount({
      userId: user.id,
      tenantId: tenant.id,
      password: "not-the-password",
      confirm: true,
      cancellationProvider: { cancelTenantBilling: cancel },
    });
    expect(result).toEqual({ ok: false, code: "invalid_password" });
    expect(cancel).not.toHaveBeenCalled();
    const kept = await basePrisma.tenant.findUnique({ where: { id: tenant.id } });
    expect(kept?.subscriptionStatus).toBe("active");
    expect(kept?.monthlyPricePence).toBe(9900);
    expect(await basePrisma.user.findUnique({ where: { id: user.id } })).not.toBeNull();
  });

  it("aborts deletion when external billing cancellation fails", async () => {
    const { tenant, user } = await createOwnerAccount("BillFail");
    await seedTenantOwnedRows(tenant.id, user.id);
    const failing: SubscriptionCancellationProvider = {
      async cancelTenantBilling() {
        return { ok: false, code: "billing_cancel_failed", provider: "stripe" };
      },
    };
    const result = await deleteOwnerAccount({
      userId: user.id,
      tenantId: tenant.id,
      password: PASSWORD,
      confirm: true,
      cancellationProvider: failing,
    });
    expect(result).toEqual({ ok: false, code: "billing_cancel_failed" });
    const kept = await basePrisma.tenant.findUnique({ where: { id: tenant.id } });
    expect(kept?.subscriptionStatus).toBe("active");
    expect(kept?.monthlyPricePence).toBe(9900);
    expect(await basePrisma.user.findUnique({ where: { id: user.id } })).not.toBeNull();
    expect((await tenantGraphCounts(tenant.id)).payments).toBe(1);
  });

  it("cancels billing, deletes the tenant, and cascades owned rows", async () => {
    const { tenant, user } = await createOwnerAccount("DeleteOk");
    await seedTenantOwnedRows(tenant.id, user.id);
    const cancel = vi.fn(async () => ({
      ok: true as const,
      provider: "internal" as const,
      cancelledSubscriptionIds: [],
    }));
    const result = await deleteOwnerAccount({
      userId: user.id,
      tenantId: tenant.id,
      password: PASSWORD,
      confirm: true,
      cancellationProvider: { cancelTenantBilling: cancel },
    });
    expect(result).toEqual({ ok: true });
    expect(cancel).toHaveBeenCalledWith({ tenantId: tenant.id, ownerEmail: user.email });
    expect(await basePrisma.tenant.findUnique({ where: { id: tenant.id } })).toBeNull();
    expect(await basePrisma.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect(await tenantGraphCounts(tenant.id)).toEqual({
      users: 0,
      sessions: 0,
      agents: 0,
      hours: 0,
      visitors: 0,
      conversations: 0,
      messages: 0,
      leads: 0,
      appointments: 0,
      workers: 0,
      workerHours: 0,
      integrations: 0,
      proposals: 0,
      jobs: 0,
      payments: 0,
      drafts: 0,
      logs: 0,
      events: 0,
    });
  });

  it("refuses platform admins and non-owners even with the correct password", async () => {
    const admin = await createOwnerAccount("AdminOwner", { role: "admin" });
    const worker = await createOwnerAccount("WorkerOwner", { role: "worker" });
    await expect(
      deleteOwnerAccount({
        userId: admin.user.id,
        tenantId: admin.tenant.id,
        password: PASSWORD,
        confirm: true,
      }),
    ).resolves.toEqual({ ok: false, code: "forbidden" });
    await expect(
      deleteOwnerAccount({
        userId: worker.user.id,
        tenantId: worker.tenant.id,
        password: PASSWORD,
        confirm: true,
      }),
    ).resolves.toEqual({ ok: false, code: "forbidden" });
    expect(await basePrisma.tenant.findUnique({ where: { id: admin.tenant.id } })).not.toBeNull();
    expect(await basePrisma.tenant.findUnique({ where: { id: worker.tenant.id } })).not.toBeNull();
  });

  it("refuses public demo owners and leaves the tenant intact", async () => {
    const existing = await basePrisma.user.findUnique({ where: { email: "iris@salon-iris.ro" } });
    const created = existing?.tenantId
      ? null
      : await createOwnerAccount("DemoIris", { email: "iris@salon-iris.ro" });
    const userId = existing?.id ?? created!.user.id;
    const tenantId = existing?.tenantId ?? created!.tenant.id;
    const cancel = vi.fn(internalBillingCancellationProvider.cancelTenantBilling);
    await expect(
      deleteOwnerAccount({
        userId,
        tenantId,
        password: PASSWORD,
        confirm: true,
        cancellationProvider: { cancelTenantBilling: cancel },
      }),
    ).resolves.toEqual({ ok: false, code: "demo_account_protected" });
    expect(cancel).not.toHaveBeenCalled();
    expect(await basePrisma.tenant.findUnique({ where: { id: tenantId } })).not.toBeNull();
    if (created) await basePrisma.tenant.delete({ where: { id: created.tenant.id } });
  });

  it("rejects passwords longer than 200 characters before hashing", async () => {
    const { tenant, user } = await createOwnerAccount("LongPass");
    const cancel = vi.fn(internalBillingCancellationProvider.cancelTenantBilling);
    await expect(
      deleteOwnerAccount({
        userId: user.id,
        tenantId: tenant.id,
        password: "x".repeat(MAX_ACCOUNT_DELETE_PASSWORD_LENGTH + 1),
        confirm: true,
        cancellationProvider: { cancelTenantBilling: cancel },
      }),
    ).resolves.toEqual({ ok: false, code: "invalid" });
    expect(cancel).not.toHaveBeenCalled();
    expect(await basePrisma.user.findUnique({ where: { id: user.id } })).not.toBeNull();
  });
});

describe("subscription cancellation providers", () => {
  const previous = process.env.STRIPE_SECRET_KEY;

  afterEach(() => {
    if (previous === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previous;
  });

  it("uses the internal provider when Stripe is not configured", async () => {
    delete process.env.STRIPE_SECRET_KEY;
    const provider = createDefaultCancellationProvider();
    await expect(
      provider.cancelTenantBilling({ tenantId: "t1", ownerEmail: "owner@example.test" }),
    ).resolves.toEqual({ ok: true, provider: "internal", cancelledSubscriptionIds: [] });
  });

  it("cancels active Stripe subscriptions for the owner email and tenant metadata", async () => {
    const calls: Array<{ method: string; url: string }> = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      calls.push({ method, url });
      if (url.includes("/customers?email=")) {
        return Response.json({ data: [{ id: "cus_owner" }], has_more: false });
      }
      if (url.includes("/customers/search")) {
        return Response.json({ data: [{ id: "cus_meta" }], has_more: false });
      }
      if (url.includes("/subscriptions?customer=cus_owner")) {
        return Response.json({
          data: [{ id: "sub_live", status: "active", customer: "cus_owner" }],
          has_more: false,
        });
      }
      if (url.includes("/subscriptions?customer=cus_meta")) {
        return Response.json({
          data: [{ id: "sub_trial", status: "trialing", customer: "cus_meta" }],
          has_more: false,
        });
      }
      if (url.includes("/subscriptions?status=all")) {
        return Response.json({
          data: [{ id: "sub_due", status: "past_due", metadata: { tenantId: "tenant_1" } }],
          has_more: false,
        });
      }
      if (method === "DELETE" && url.includes("/subscriptions/")) {
        return Response.json({ id: url.split("/").pop(), status: "canceled" });
      }
      return new Response("unexpected", { status: 500 });
    };

    const provider = createStripeCancellationProvider({ secretKey: "sk_test_123", fetchImpl });
    const result = await cancelTenantBillingBeforeDelete(
      { tenantId: "tenant_1", ownerEmail: "Owner@Example.Test" },
      provider,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.provider).toBe("stripe");
      expect(result.cancelledSubscriptionIds.sort()).toEqual(["sub_due", "sub_live", "sub_trial"]);
    }
    expect(calls.some((call) => call.method === "DELETE" && call.url.includes("/subscriptions/sub_live"))).toBe(
      true,
    );
  });

  it("returns a structured failure when Stripe cancellation fails", async () => {
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      if (url.includes("/customers?email=")) {
        return Response.json({ data: [{ id: "cus_owner" }], has_more: false });
      }
      if (url.includes("/search")) {
        return Response.json({ data: [] });
      }
      if (url.includes("/subscriptions?customer=") || url.includes("/subscriptions?status=all")) {
        return Response.json({ data: [{ id: "sub_live", status: "active" }], has_more: false });
      }
      if (method === "DELETE") {
        return new Response("nope", { status: 500 });
      }
      return new Response("unexpected", { status: 500 });
    };
    const provider = createStripeCancellationProvider({ secretKey: "sk_test_123", fetchImpl });
    await expect(
      cancelTenantBillingBeforeDelete({ tenantId: "tenant_1", ownerEmail: "owner@example.test" }, provider),
    ).resolves.toEqual({ ok: false, code: "billing_cancel_failed", provider: "stripe" });
  });

  it("does not cancel Stripe customers or subscriptions tagged for another tenant", async () => {
    const cancelled: string[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      if (url.includes("/customers?email=")) {
        return Response.json({
          data: [
            { id: "cus_ours", metadata: { tenantId: "tenant_1" } },
            { id: "cus_other", metadata: { tenantId: "tenant_other" } },
          ],
          has_more: false,
        });
      }
      if (url.includes("/customers/search")) {
        return Response.json({ data: [], has_more: false });
      }
      if (url.includes("/subscriptions?customer=cus_ours")) {
        return Response.json({
          data: [{ id: "sub_ours", status: "active", customer: "cus_ours", metadata: { tenantId: "tenant_1" } }],
          has_more: false,
        });
      }
      if (url.includes("/subscriptions?customer=cus_other")) {
        return Response.json({
          data: [{ id: "sub_other", status: "active", customer: "cus_other", metadata: { tenantId: "tenant_other" } }],
          has_more: false,
        });
      }
      if (url.includes("/subscriptions?status=all")) {
        return Response.json({
          data: [
            { id: "sub_ours", status: "active", customer: "cus_ours", metadata: { tenantId: "tenant_1" } },
            { id: "sub_other", status: "active", customer: "cus_other", metadata: { tenantId: "tenant_other" } },
          ],
          has_more: false,
        });
      }
      if (method === "DELETE" && url.includes("/subscriptions/")) {
        cancelled.push(url.split("/").pop() ?? "");
        return Response.json({ status: "canceled" });
      }
      return new Response("unexpected", { status: 500 });
    };
    const provider = createStripeCancellationProvider({ secretKey: "sk_test_123", fetchImpl });
    const result = await cancelTenantBillingBeforeDelete(
      { tenantId: "tenant_1", ownerEmail: "shared@example.test" },
      provider,
    );
    expect(result.ok).toBe(true);
    expect(cancelled).toEqual(["sub_ours"]);
  });

  it("fails closed when Stripe search returns 400 or 404", async () => {
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("/customers?email=")) {
        return Response.json({ data: [{ id: "cus_owner" }], has_more: false });
      }
      if (url.includes("/search")) {
        return new Response("search failed", { status: 400 });
      }
      return new Response("unexpected", { status: 500 });
    };
    const provider = createStripeCancellationProvider({ secretKey: "sk_test_123", fetchImpl });
    await expect(
      cancelTenantBillingBeforeDelete({ tenantId: "tenant_1", ownerEmail: "owner@example.test" }, provider),
    ).resolves.toEqual({ ok: false, code: "billing_cancel_failed", provider: "stripe" });
  });

  it("cancels a mixed-case Stripe customer email when the list filter misses it", async () => {
    const cancelled: string[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      if (url.includes("/customers?email=")) {
        return Response.json({ data: [], has_more: false });
      }
      if (url.includes("/customers/search")) {
        return Response.json({ data: [], has_more: false });
      }
      if (url.includes("/subscriptions?status=all")) {
        return Response.json({
          data: [
            {
              id: "sub_mixed",
              status: "active",
              customer: { id: "cus_mixed", email: "Owner@Example.Test" },
            },
          ],
          has_more: false,
        });
      }
      if (method === "DELETE" && url.includes("/subscriptions/sub_mixed")) {
        cancelled.push("sub_mixed");
        return Response.json({ status: "canceled" });
      }
      return new Response("unexpected", { status: 500 });
    };
    const provider = createStripeCancellationProvider({ secretKey: "sk_test_123", fetchImpl });
    const result = await cancelTenantBillingBeforeDelete(
      { tenantId: "tenant_1", ownerEmail: "owner@example.test" },
      provider,
    );
    expect(result.ok).toBe(true);
    expect(cancelled).toEqual(["sub_mixed"]);
  });

  it("finds a newly created subscription from the direct list when search is empty", async () => {
    const cancelled: string[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      if (url.includes("/customers?email=")) {
        return Response.json({ data: [], has_more: false });
      }
      if (url.includes("/customers/search")) {
        return Response.json({ data: [], has_more: false });
      }
      if (url.includes("/subscriptions?status=all")) {
        return Response.json({
          data: [
            {
              id: "sub_fresh",
              status: "active",
              customer: { id: "cus_fresh", metadata: { tenantId: "tenant_1" } },
              metadata: { tenantId: "tenant_1" },
            },
          ],
          has_more: false,
        });
      }
      if (method === "DELETE" && url.includes("/subscriptions/sub_fresh")) {
        cancelled.push("sub_fresh");
        return Response.json({ status: "canceled" });
      }
      return new Response("unexpected", { status: 500 });
    };
    const provider = createStripeCancellationProvider({ secretKey: "sk_test_123", fetchImpl });
    const result = await cancelTenantBillingBeforeDelete(
      { tenantId: "tenant_1", ownerEmail: "billing@example.test" },
      provider,
    );
    expect(result.ok).toBe(true);
    expect(cancelled).toEqual(["sub_fresh"]);
  });
});

describe("account deletion copy stays in RO and EN", () => {
  it("keeps matching billing and login keys with the required promises", () => {
    expect(Object.keys(ro.billingHub).sort()).toEqual(Object.keys(en.billingHub).sort());
    expect(ro.billingHub.dangerTitle).toBe("Ștergere cont și anulare abonament");
    expect(en.billingHub.dangerTitle).toBe("Delete account & cancel subscription");
    expect(ro.billingHub.dangerAnytime).toMatch(/orice moment/);
    expect(en.billingHub.dangerAnytime).toMatch(/any time/);
    expect(ro.billingHub.dangerBillingStopped).toMatch(/nu veți mai fi facturat/);
    expect(en.billingHub.dangerBillingStopped).toMatch(/will not be billed again/);
    expect(ro.billingHub.dangerDataDeleted).toMatch(/definitiv/);
    expect(en.billingHub.dangerDataDeleted).toMatch(/permanently deleted/);
    expect(ro.auth.accountDeletedBody).toMatch(/Nu vor mai exista taxe viitoare/);
    expect(en.auth.accountDeletedBody).toMatch(/No future charges will occur/);
    expect(ro.billingHub.dangerDemoProtected).toMatch(/demo public/);
    expect(en.billingHub.dangerDemoProtected).toMatch(/demo account cannot be deleted/);
  });
});
