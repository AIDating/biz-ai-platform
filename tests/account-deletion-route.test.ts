import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "@/lib/password";
import { basePrisma } from "@/lib/db";
import { createTenant } from "./helpers";

const getCurrentUser = vi.fn();
const destroySession = vi.fn();

vi.mock("@/lib/auth", () => ({
  getCurrentUser: () => getCurrentUser(),
  destroySession: () => destroySession(),
}));

const { POST } = await import("@/app/api/dashboard/account/delete/route");

const PASSWORD = "OwnerDelete2026!";

async function createOwner() {
  const tenant = await createTenant(`Route${randomBytes(2).toString("hex")}`);
  const user = await basePrisma.user.create({
    data: {
      tenantId: tenant.id,
      email: `route-${randomBytes(3).toString("hex")}@example.test`,
      name: "Route Owner",
      passwordHash: await hashPassword(PASSWORD),
      role: "owner",
    },
  });
  return { tenant, user };
}

function deleteRequest(body: unknown) {
  return new Request("http://local/api/dashboard/account/delete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/dashboard/account/delete", () => {
  beforeEach(() => {
    getCurrentUser.mockReset();
    destroySession.mockReset();
    destroySession.mockResolvedValue(undefined);
  });

  it("rejects an unauthenticated caller", async () => {
    getCurrentUser.mockResolvedValue(null);
    const response = await POST(deleteRequest({ password: PASSWORD, confirm: true }));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
    expect(destroySession).not.toHaveBeenCalled();
  });

  it("rejects a platform admin and a user without a tenant", async () => {
    getCurrentUser.mockResolvedValue({
      id: "admin",
      email: "admin@redline.ro",
      name: "Admin",
      role: "admin",
      tenantId: "",
      tenantName: "",
      publicKey: "",
    });
    const admin = await POST(deleteRequest({ password: PASSWORD, confirm: true }));
    expect(admin.status).toBe(403);

    getCurrentUser.mockResolvedValue({
      id: "owner",
      email: "owner@example.test",
      name: "Owner",
      role: "owner",
      tenantId: "",
      tenantName: "",
      publicKey: "",
    });
    const emptyTenant = await POST(deleteRequest({ password: PASSWORD, confirm: true }));
    expect(emptyTenant.status).toBe(403);
    expect(destroySession).not.toHaveBeenCalled();
  });

  it("rejects a non-owner role", async () => {
    getCurrentUser.mockResolvedValue({
      id: "worker",
      email: "worker@example.test",
      name: "Worker",
      role: "worker",
      tenantId: "tenant_1",
      tenantName: "Shop",
      publicKey: "pk",
    });
    const response = await POST(deleteRequest({ password: PASSWORD, confirm: true }));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "forbidden" });
  });

  it("requires a password and explicit confirmation", async () => {
    const { user, tenant } = await createOwner();
    getCurrentUser.mockResolvedValue({
      id: user.id,
      email: user.email,
      name: user.name,
      role: "owner",
      tenantId: tenant.id,
      tenantName: tenant.name,
      publicKey: tenant.publicKey,
    });
    const missing = await POST(deleteRequest({ password: "", confirm: true }));
    expect(missing.status).toBe(400);
    const unconfirmed = await POST(deleteRequest({ password: PASSWORD, confirm: false }));
    expect(unconfirmed.status).toBe(400);
    expect(await basePrisma.tenant.findUnique({ where: { id: tenant.id } })).not.toBeNull();
  });

  it("returns invalid_password and keeps the account when the password is wrong", async () => {
    const { user, tenant } = await createOwner();
    getCurrentUser.mockResolvedValue({
      id: user.id,
      email: user.email,
      name: user.name,
      role: "owner",
      tenantId: tenant.id,
      tenantName: tenant.name,
      publicKey: tenant.publicKey,
    });
    const response = await POST(deleteRequest({ password: "wrong-password", confirm: true }));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "invalid_password" });
    expect(await basePrisma.user.findUnique({ where: { id: user.id } })).not.toBeNull();
    expect(destroySession).not.toHaveBeenCalled();
  });

  it("rejects a public demo owner", async () => {
    getCurrentUser.mockResolvedValue({
      id: "demo",
      email: "iris@salon-iris.ro",
      name: "Ioana Ionescu",
      role: "owner",
      tenantId: "tenant_demo",
      tenantName: "Salon Iris",
      publicKey: "pk_demo",
    });
    const response = await POST(deleteRequest({ password: PASSWORD, confirm: true }));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "demo_account_protected" });
    expect(destroySession).not.toHaveBeenCalled();
  });

  it("rejects passwords longer than 200 characters", async () => {
    const { user, tenant } = await createOwner();
    getCurrentUser.mockResolvedValue({
      id: user.id,
      email: user.email,
      name: user.name,
      role: "owner",
      tenantId: tenant.id,
      tenantName: tenant.name,
      publicKey: tenant.publicKey,
    });
    const response = await POST(deleteRequest({ password: "x".repeat(201), confirm: true }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid" });
    expect(await basePrisma.tenant.findUnique({ where: { id: tenant.id } })).not.toBeNull();
  });

  it("rate-limits deletion attempts before checking the password", async () => {
    const { user, tenant } = await createOwner();
    getCurrentUser.mockResolvedValue({
      id: user.id,
      email: user.email,
      name: user.name,
      role: "owner",
      tenantId: tenant.id,
      tenantName: tenant.name,
      publicKey: tenant.publicKey,
    });
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const response = await POST(deleteRequest({ password: "wrong-password", confirm: true }));
      expect(response.status).toBe(403);
    }
    const limited = await POST(deleteRequest({ password: "wrong-password", confirm: true }));
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: "rate_limited" });
    expect(await basePrisma.tenant.findUnique({ where: { id: tenant.id } })).not.toBeNull();
  });

  it("keeps the deletion rate limit even when the forwarded IP changes", async () => {
    const { user, tenant } = await createOwner();
    getCurrentUser.mockResolvedValue({
      id: user.id,
      email: user.email,
      name: user.name,
      role: "owner",
      tenantId: tenant.id,
      tenantName: tenant.name,
      publicKey: tenant.publicKey,
    });
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const response = await POST(
        new Request("http://local/api/dashboard/account/delete", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": `203.0.113.${attempt + 1}`,
          },
          body: JSON.stringify({ password: "wrong-password", confirm: true }),
        }),
      );
      expect(response.status).toBe(403);
    }
    const limited = await POST(
      new Request("http://local/api/dashboard/account/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "203.0.113.99",
        },
        body: JSON.stringify({ password: "wrong-password", confirm: true }),
      }),
    );
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: "rate_limited" });
    expect(await basePrisma.tenant.findUnique({ where: { id: tenant.id } })).not.toBeNull();
  });

  it("deletes the tenant, clears the session, and returns ok", async () => {
    const { user, tenant } = await createOwner();
    getCurrentUser.mockResolvedValue({
      id: user.id,
      email: user.email,
      name: user.name,
      role: "owner",
      tenantId: tenant.id,
      tenantName: tenant.name,
      publicKey: tenant.publicKey,
    });
    const response = await POST(deleteRequest({ password: PASSWORD, confirm: true }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(destroySession).toHaveBeenCalledOnce();
    expect(await basePrisma.tenant.findUnique({ where: { id: tenant.id } })).toBeNull();
    expect(await basePrisma.user.findUnique({ where: { id: user.id } })).toBeNull();
  });
});
