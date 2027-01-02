import type { PrismaClient } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cronRequestAuthorized } from "@/lib/cron-auth";
import {
  appointmentRetentionCutoff,
  logAppointmentRetention,
  prismaAppointmentRetentionStore,
  purgeExpiredAppointments,
  type AppointmentRetentionStore,
} from "@/lib/appointment-retention";

const SECRET = "test-cron-secret";

describe("appointmentRetentionCutoff", () => {
  it("subtracts three calendar months in UTC, keeping the time of day", () => {
    const cutoff = appointmentRetentionCutoff(new Date("2026-12-10T02:30:45.123Z"));
    expect(cutoff.toISOString()).toBe("2026-09-10T02:30:45.123Z");
  });

  it("crosses the year boundary", () => {
    const cutoff = appointmentRetentionCutoff(new Date("2026-01-15T00:00:00.000Z"));
    expect(cutoff.toISOString()).toBe("2025-10-15T00:00:00.000Z");
  });

  it("clamps a day that does not exist in the target month", () => {
    expect(appointmentRetentionCutoff(new Date("2024-05-31T06:00:00.000Z")).toISOString()).toBe(
      "2024-02-29T06:00:00.000Z",
    );
    expect(appointmentRetentionCutoff(new Date("2025-05-31T06:00:00.000Z")).toISOString()).toBe(
      "2025-02-28T06:00:00.000Z",
    );
    expect(appointmentRetentionCutoff(new Date("2026-03-31T23:59:59.999Z")).toISOString()).toBe(
      "2025-12-31T23:59:59.999Z",
    );
  });

  it("accepts an injected month count", () => {
    const cutoff = appointmentRetentionCutoff(new Date("2026-12-10T04:00:00.000Z"), 1);
    expect(cutoff.toISOString()).toBe("2026-11-10T04:00:00.000Z");
  });

  it("rejects an invalid clock", () => {
    expect(() => appointmentRetentionCutoff(new Date("not-a-date"))).toThrow(TypeError);
  });
});

describe("purgeExpiredAppointments", () => {
  const logs: string[] = [];

  afterEach(() => {
    logs.length = 0;
    vi.restoreAllMocks();
  });

  it("keeps an appointment whose end is still inside the retention window", async () => {
    const cutoff = new Date("2026-09-10T04:00:00.000Z");
    const clients = [{ id: "client-1" }];
    const conversations = [{ id: "conversation-1" }];
    const notificationLogs = [{ id: "log-1", appointmentId: "spanning" }];
    const store = memoryStore([
      {
        id: "spanning",
        endsAt: new Date("2026-09-10T04:30:00.000Z"),
      },
      {
        id: "ended",
        endsAt: new Date("2026-09-10T03:59:59.999Z"),
      },
    ]);

    const result = await purgeExpiredAppointments({
      store: store.api,
      cutoff,
      log: () => {},
    });

    expect(result.deleted).toBe(1);
    expect(store.ids()).toEqual(["spanning"]);
    expect(clients).toEqual([{ id: "client-1" }]);
    expect(conversations).toEqual([{ id: "conversation-1" }]);
    expect(notificationLogs).toEqual([{ id: "log-1", appointmentId: "spanning" }]);
  });

  it("deletes only endsAt values strictly older than an injected cutoff, in batches", async () => {
    const cutoff = new Date("2026-09-10T04:00:00.000Z");
    const workers = [{ id: "worker-1" }];
    const store = memoryStore([
      { id: "old-a", endsAt: new Date("2026-09-10T03:59:59.999Z") },
      { id: "old-b", endsAt: new Date("2026-06-01T00:00:00.000Z") },
      { id: "old-c", endsAt: new Date("2026-01-01T00:00:00.000Z") },
      { id: "old-d", endsAt: new Date("2025-12-01T00:00:00.000Z") },
      { id: "old-e", endsAt: new Date("2025-09-10T04:00:00.000Z") },
      { id: "exact", endsAt: new Date("2026-09-10T04:00:00.000Z") },
      { id: "future", endsAt: new Date("2026-12-10T04:00:00.000Z") },
    ]);

    const result = await purgeExpiredAppointments({
      store: store.api,
      cutoff,
      batchSize: 2,
      log: (entry) => logs.push(JSON.stringify(entry.deleted)),
    });

    expect(result.deleted).toBe(5);
    expect(result.batches).toBe(3);
    expect(result.truncated).toBe(false);
    expect(result.cutoff).toBe(cutoff);
    expect(store.ids()).toEqual(["exact", "future"]);
    expect(workers).toEqual([{ id: "worker-1" }]);
    expect(store.deleteCalls.every((call) => call.length <= 2)).toBe(true);
    expect(store.deleteCalls[0]).toEqual(["old-e", "old-d"]);
  });

  it("is idempotent once expired rows are gone", async () => {
    const store = memoryStore([
      { id: "keep", endsAt: new Date("2026-12-01T00:00:00.000Z") },
    ]);
    const cutoff = new Date("2026-09-10T04:00:00.000Z");

    const first = await purgeExpiredAppointments({
      store: store.api,
      cutoff,
      log: () => {},
    });
    const second = await purgeExpiredAppointments({
      store: store.api,
      cutoff,
      log: () => {},
    });

    expect(first.deleted).toBe(0);
    expect(second.deleted).toBe(0);
    expect(second.batches).toBe(0);
    expect(store.ids()).toEqual(["keep"]);
  });

  it("reports a truncated run and lets the next run continue", async () => {
    const store = memoryStore([
      { id: "a", endsAt: new Date("2026-01-01T00:00:00.000Z") },
      { id: "b", endsAt: new Date("2026-01-02T00:00:00.000Z") },
      { id: "c", endsAt: new Date("2026-01-03T00:00:00.000Z") },
    ]);
    const cutoff = new Date("2026-09-10T00:00:00.000Z");

    const first = await purgeExpiredAppointments({
      store: store.api,
      cutoff,
      batchSize: 2,
      maxBatches: 1,
      log: () => {},
    });
    expect(first.deleted).toBe(2);
    expect(first.truncated).toBe(true);
    expect(store.ids()).toEqual(["c"]);

    const second = await purgeExpiredAppointments({
      store: store.api,
      cutoff,
      batchSize: 2,
      maxBatches: 1,
      log: () => {},
    });
    expect(second.deleted).toBe(1);
    expect(second.truncated).toBe(false);
    expect(store.ids()).toEqual([]);
  });

  it("continues when another run already deleted the matched batch", async () => {
    const rows = [{ id: "expired", endsAt: new Date("2026-01-01T00:00:00.000Z") }];
    const store: AppointmentRetentionStore = {
      async findExpiredIds(cutoff) {
        return rows
          .filter((row) => row.endsAt.getTime() < cutoff.getTime())
          .map((row) => row.id);
      },
      async deleteByIds() {
        rows.length = 0;
        return 0;
      },
    };

    const result = await purgeExpiredAppointments({
      store,
      cutoff: new Date("2026-09-10T00:00:00.000Z"),
      log: () => {},
    });

    expect(result.deleted).toBe(0);
    expect(result.truncated).toBe(false);
    expect(rows).toEqual([]);
  });

  it("stops when a matched batch deletes nothing", async () => {
    const store: AppointmentRetentionStore = {
      async findExpiredIds() {
        return ["stuck"];
      },
      async deleteByIds() {
        return 0;
      },
    };

    await expect(
      purgeExpiredAppointments({
        store,
        cutoff: new Date("2026-09-10T00:00:00.000Z"),
        log: (entry) => logs.push(`${entry.deleted}:${entry.truncated}`),
      }),
    ).rejects.toThrow(/deleted none/);
    expect(logs).toEqual(["0:true"]);
  });

  it("computes the cutoff from an injected clock when none is passed", async () => {
    const store = memoryStore([
      { id: "expired", endsAt: new Date("2026-09-10T03:59:59.999Z") },
      { id: "kept", endsAt: new Date("2026-09-10T04:00:00.000Z") },
    ]);

    const result = await purgeExpiredAppointments({
      store: store.api,
      now: new Date("2026-12-10T04:00:00.000Z"),
      log: () => {},
    });

    expect(result.cutoff.toISOString()).toBe("2026-09-10T04:00:00.000Z");
    expect(result.deleted).toBe(1);
    expect(store.ids()).toEqual(["kept"]);
  });

  it("logs counts and the cutoff without row identifiers", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    const cutoff = new Date("2026-09-10T04:00:00.000Z");
    logAppointmentRetention({ deleted: 4, batches: 1, cutoff, truncated: false });
    expect(spy).toHaveBeenCalledOnce();
    expect(spy.mock.calls[0]?.[0]).toBe(
      JSON.stringify({
        event: "appointment_retention",
        deleted: 4,
        batches: 1,
        cutoff: "2026-09-10T04:00:00.000Z",
        truncated: false,
      }),
    );
  });
});

describe("prismaAppointmentRetentionStore", () => {
  it("reads and deletes appointments only, and skips an empty id list", async () => {
    const findMany = vi.fn(async () => [{ id: "appt-1" }]);
    const deleteMany = vi.fn(async () => ({ count: 1 }));
    const notificationLogDelete = vi.fn();
    const clientDelete = vi.fn();
    const conversationDelete = vi.fn();
    const db = {
      appointment: { findMany, deleteMany },
      notificationLog: { deleteMany: notificationLogDelete },
      client: { deleteMany: clientDelete },
      conversation: { deleteMany: conversationDelete },
    } as unknown as PrismaClient;
    const store = prismaAppointmentRetentionStore(db);
    const cutoff = new Date("2026-09-10T04:00:00.000Z");

    await expect(store.findExpiredIds(cutoff, 25)).resolves.toEqual(["appt-1"]);
    expect(findMany).toHaveBeenCalledWith({
      where: { endsAt: { lt: cutoff } },
      select: { id: true },
      orderBy: [{ endsAt: "asc" }, { id: "asc" }],
      take: 25,
    });

    await expect(store.deleteByIds(["appt-1"], cutoff)).resolves.toBe(1);
    expect(deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["appt-1"] }, endsAt: { lt: cutoff } },
    });
    await expect(store.deleteByIds([], cutoff)).resolves.toBe(0);
    expect(deleteMany).toHaveBeenCalledOnce();
    expect(notificationLogDelete).not.toHaveBeenCalled();
    expect(clientDelete).not.toHaveBeenCalled();
    expect(conversationDelete).not.toHaveBeenCalled();
  });
});

describe("cronRequestAuthorized", () => {
  it("accepts only the bearer value of the configured secret", () => {
    expect(cronRequestAuthorized(`Bearer ${SECRET}`, SECRET)).toBe(true);
  });

  it("rejects a missing secret, a missing header, and a mismatched header", () => {
    expect(cronRequestAuthorized(`Bearer ${SECRET}`, undefined)).toBe(false);
    expect(cronRequestAuthorized(`Bearer ${SECRET}`, "")).toBe(false);
    expect(cronRequestAuthorized(null, SECRET)).toBe(false);
    expect(cronRequestAuthorized("", SECRET)).toBe(false);
    expect(cronRequestAuthorized("Bearer wrong-secret", SECRET)).toBe(false);
    expect(cronRequestAuthorized(`bearer ${SECRET}`, SECRET)).toBe(false);
    expect(cronRequestAuthorized(SECRET, SECRET)).toBe(false);
    expect(cronRequestAuthorized(`Bearer  ${SECRET}`, SECRET)).toBe(false);
  });
});

function memoryStore(seed: { id: string; endsAt: Date }[]) {
  const rows = [...seed];
  const deleteCalls: string[][] = [];
  const api: AppointmentRetentionStore = {
    async findExpiredIds(cutoff, limit) {
      return rows
        .filter((row) => row.endsAt.getTime() < cutoff.getTime())
        .sort((a, b) => a.endsAt.getTime() - b.endsAt.getTime() || a.id.localeCompare(b.id))
        .slice(0, limit)
        .map((row) => row.id);
    },
    async deleteByIds(ids, cutoff) {
      deleteCalls.push([...ids]);
      const idSet = new Set(ids);
      const before = rows.length;
      const kept = rows.filter(
        (row) => !(idSet.has(row.id) && row.endsAt.getTime() < cutoff.getTime()),
      );
      rows.length = 0;
      rows.push(...kept);
      return before - rows.length;
    },
  };
  return {
    api,
    deleteCalls,
    ids: () => rows.map((row) => row.id).sort(),
  };
}
