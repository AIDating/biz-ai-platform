import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import {
  WORKER_ROLES,
  normalizeWorkerRole,
  workerRoleEditorState,
  workerRoleLabel,
} from "@/lib/booking-plan";
import { workerSchema } from "@/lib/validators";

const hours = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
  dayOfWeek: day,
  enabled: day >= 1 && day <= 5,
  startMin: 9 * 60,
  endMin: 17 * 60,
}));

describe("worker roles", () => {
  it("offers room beside the older roles, with Other last", () => {
    expect(WORKER_ROLES).toEqual(["doctor", "barber", "waiter", "table", "room", "other"]);
    expect(Object.keys(ro.workers.roles)).toEqual([...WORKER_ROLES]);
    expect(Object.keys(en.workers.roles)).toEqual([...WORKER_ROLES]);
    expect(ro.workers.roles.room).toBe("Cameră");
    expect(ro.workers.roles.other).toBe("Altul");
    expect(en.workers.roles.room).toBe("Room");
    expect(en.workers.roles.other).toBe("Other");
  });

  it("translates predefined roles and shows custom text unchanged", () => {
    expect(workerRoleLabel("room", "ro")).toBe("Cameră");
    expect(workerRoleLabel("room", "en")).toBe("Room");
    expect(workerRoleLabel("barber", "ro")).toBe("Frizer");
    expect(workerRoleLabel("other", "ro")).toBe("Altul");
    expect(workerRoleLabel("other", "en")).toBe("Other");
    expect(workerRoleLabel("Apartament", "ro")).toBe("Apartament");
    expect(workerRoleLabel("Apartament", "en")).toBe("Apartament");
    expect(workerRoleLabel("Mașină", "en")).not.toBe("Other");
    expect(workerRoleLabel("Teren", "ro")).not.toBe("Altul");
  });

  it("accepts predefined keys and custom text, and keeps Other when the custom name is empty", () => {
    expect(normalizeWorkerRole("room")).toBe("room");
    expect(normalizeWorkerRole("other", "")).toBe("other");
    expect(normalizeWorkerRole("other", "   ")).toBe("other");
    expect(normalizeWorkerRole("other", "  Apartament  ")).toBe("Apartament");
    expect(normalizeWorkerRole("other", "x".repeat(80))).toBe("x".repeat(60));
    expect(normalizeWorkerRole("", "")).toBeNull();
    expect(normalizeWorkerRole("   ")).toBeNull();

    expect(workerRoleEditorState("room")).toEqual({ role: "room", custom: "" });
    expect(workerRoleEditorState("waiter")).toEqual({ role: "waiter", custom: "" });
    expect(workerRoleEditorState("Apartament")).toEqual({ role: "other", custom: "Apartament" });
    expect(workerRoleEditorState("other")).toEqual({ role: "other", custom: "" });

    expect(workerSchema.safeParse({ customName: "Ana", role: "room", customRole: "", hours }).success).toBe(true);
    expect(workerSchema.safeParse({ customName: "", role: "other", customRole: "Teren", hours }).success).toBe(true);
    expect(workerSchema.safeParse({ customName: "", role: "other", customRole: "", hours }).success).toBe(true);
    expect(workerSchema.safeParse({ customName: "", role: "", customRole: "", hours }).success).toBe(false);
  });
});
