import { beforeEach, describe, expect, it, vi } from "vitest";

const queryRaw = vi.fn();

vi.mock("@/lib/db", () => ({
  basePrisma: {
    $queryRaw: (...args: unknown[]) => queryRaw(...args),
  },
}));

vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return {
    ...actual,
    connection: async () => undefined,
  };
});

const { GET } = await import("@/app/api/health/route");
const { checkHealth } = await import("@/lib/health");

describe("GET /api/health", () => {
  beforeEach(() => {
    queryRaw.mockReset();
  });

  it("returns ok when the database answers", async () => {
    queryRaw.mockResolvedValue([{ "?column?": 1 }]);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body = await response.json();
    expect(body).toEqual({ status: "ok", db: "ok" });
    expect(JSON.stringify(body)).not.toMatch(/postgres|password|secret|DATABASE_URL/i);
  });

  it("returns 503 without leaking the database error", async () => {
    queryRaw.mockRejectedValue(new Error("connect ECONNREFUSED postgresql://user:secret@db/neondb"));
    const response = await GET();
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body).toEqual({ status: "error", db: "unavailable" });
    expect(JSON.stringify(body)).not.toMatch(/ECONNREFUSED|secret|postgresql/i);
  });
});

describe("checkHealth", () => {
  it("maps a thrown query to unavailable", async () => {
    const result = await checkHealth(async () => {
      throw new Error("db down");
    });
    expect(result).toEqual({ ok: false, status: "error", db: "unavailable" });
  });
});
