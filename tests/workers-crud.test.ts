import { describe, expect, it } from "vitest";
import { bookAppointment, BookingConflictError } from "@/lib/booking";
import { basePrisma } from "@/lib/db";
import { getAvailableSlots } from "@/lib/slots";
import { isBusinessSlotPreset, isAcceptedSlotMinutes, normalizeSlotMinutes, BUSINESS_SLOT_PRESETS } from "@/lib/services";
import {
  MAX_WORKERS,
  assignAppointmentWorker,
  createWorker,
  deleteWorker,
  getWorker,
  hoursAreValid,
  listWorkers,
  updateWorker,
  type WorkerHoursInput,
} from "@/lib/workers";
import { createTenant } from "./helpers";

function week(patch?: Partial<Record<number, Partial<WorkerHoursInput>>>): WorkerHoursInput[] {
  return [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    dayOfWeek: day,
    enabled: day >= 1 && day <= 5,
    startMin: 9 * 60,
    endMin: 17 * 60,
    ...(patch?.[day] ?? {}),
  }));
}

describe("worker settings", () => {
  it("creates a worker with a weekly schedule and a localized default name", async () => {
    const tenant = await createTenant("Team Create");
    const created = await createWorker(tenant.id, {
      customName: "",
      role: "barber",
      hours: week({ 6: { enabled: true, startMin: 10 * 60, endMin: 14 * 60 } }),
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.worker.position).toBe(1);
    expect(created.worker.role).toBe("barber");
    expect(created.worker.hours).toHaveLength(7);
    expect(created.worker.hours.find((hour) => hour.dayOfWeek === 6)).toEqual({
      dayOfWeek: 6,
      enabled: true,
      startMin: 10 * 60,
      endMin: 14 * 60,
    });
    const rows = await listWorkers(tenant.id);
    expect(rows).toHaveLength(1);
  });

  it("numbers workers in the order they were added", async () => {
    const tenant = await createTenant("Team Order");
    await createWorker(tenant.id, { customName: "Ana", role: "doctor", hours: week() });
    await createWorker(tenant.id, { customName: "", role: "other", hours: week() });
    const rows = await listWorkers(tenant.id);
    expect(rows.map((row) => row.position)).toEqual([1, 2]);
    expect(rows[1]?.customName).toBe("");
  });

  it("renames a worker and marks a day off", async () => {
    const tenant = await createTenant("Team Update");
    const created = await createWorker(tenant.id, { customName: "Radu", role: "barber", hours: week() });
    if (!created.ok) throw new Error("worker not created");

    const updated = await updateWorker(tenant.id, created.worker.id, {
      customName: "Radu M.",
      role: "waiter",
      hours: week({ 1: { enabled: false } }),
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.worker.customName).toBe("Radu M.");
    expect(updated.worker.role).toBe("waiter");
    expect(updated.worker.hours.find((hour) => hour.dayOfWeek === 1)?.enabled).toBe(false);
    // Monday off must not erase the other five working days.
    expect(updated.worker.hours.filter((hour) => hour.enabled)).toHaveLength(4);
  });

  it("rejects a schedule whose closing time is before opening", async () => {
    const tenant = await createTenant("Team Invalid");
    const bad = week({ 2: { startMin: 18 * 60, endMin: 9 * 60 } });
    expect(hoursAreValid(bad)).toBe(false);
    const result = await createWorker(tenant.id, { customName: "X", role: "other", hours: bad });
    expect(result).toEqual({ ok: false, error: "invalid" });
    expect(await listWorkers(tenant.id)).toHaveLength(0);
  });

  it("stops at the worker limit", async () => {
    const tenant = await createTenant("Team Limit");
    for (let index = 0; index < MAX_WORKERS; index += 1) {
      const result = await createWorker(tenant.id, { customName: `W${index}`, role: "other", hours: week() });
      expect(result.ok).toBe(true);
    }
    const extra = await createWorker(tenant.id, { customName: "Too many", role: "other", hours: week() });
    expect(extra).toEqual({ ok: false, error: "limit" });
  }, 60_000);

  it("deleting a worker keeps the booking and clears its worker", async () => {
    const tenant = await createTenant("Team Delete");
    const created = await createWorker(tenant.id, { customName: "Ion", role: "barber", hours: week() });
    if (!created.ok) throw new Error("worker not created");

    const startsAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const appointment = await basePrisma.appointment.create({
      data: {
        tenantId: tenant.id,
        workerId: created.worker.id,
        clientName: "Client",
        clientPhone: "0722111222",
        startsAt,
        endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
      },
    });

    expect(await deleteWorker(tenant.id, created.worker.id)).toBe(true);
    expect(await getWorker(tenant.id, created.worker.id)).toBeNull();
    expect(await basePrisma.workerHours.count({ where: { workerId: created.worker.id } })).toBe(0);
    const row = await basePrisma.appointment.findFirst({ where: { id: appointment.id, tenantId: tenant.id } });
    expect(row?.workerId).toBeNull();
  });
});

describe("assigning a worker to an appointment", () => {
  it("assigns, clears, and refuses a double booking for the same worker", async () => {
    const tenant = await createTenant("Assign Team");
    const first = await createWorker(tenant.id, { customName: "Mihai", role: "barber", hours: week() });
    const second = await createWorker(tenant.id, { customName: "Vlad", role: "barber", hours: week() });
    if (!first.ok || !second.ok) throw new Error("workers not created");

    const startsAt = new Date("2026-12-21T10:00:00.000Z");
    const endsAt = new Date(startsAt.getTime() + 30 * 60 * 1000);
    const unu = await basePrisma.appointment.create({
      data: { tenantId: tenant.id, clientName: "Unu", clientPhone: "0722000001", startsAt, endsAt },
    });
    // An overlapping booking already held by the second worker.
    const doi = await basePrisma.appointment.create({
      data: {
        tenantId: tenant.id,
        workerId: second.worker.id,
        clientName: "Doi",
        clientPhone: "0722000002",
        startsAt,
        endsAt,
      },
    });

    expect(await assignAppointmentWorker(tenant.id, unu.id, first.worker.id)).toEqual({ ok: true });
    const afterAssign = await basePrisma.appointment.findFirst({ where: { id: unu.id } });
    expect(afterAssign?.workerId).toBe(first.worker.id);

    // Both bookings overlap, so moving the second one onto the first worker must fail.
    expect(await assignAppointmentWorker(tenant.id, doi.id, first.worker.id)).toEqual({
      ok: false,
      error: "conflict",
    });

    // An unassigned visit occupies every worker, so clearing one while another
    // overlapping booking is still held must be refused.
    expect(await assignAppointmentWorker(tenant.id, unu.id, null)).toEqual({
      ok: false,
      error: "conflict",
    });

    // A booking at another hour is free to take the same worker.
    await basePrisma.appointment.updateMany({
      where: { id: doi.id },
      data: {
        startsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000),
        endsAt: new Date(endsAt.getTime() + 2 * 60 * 60 * 1000),
      },
    });
    expect(await assignAppointmentWorker(tenant.id, unu.id, null)).toEqual({ ok: true });
    const cleared = await basePrisma.appointment.findFirst({ where: { id: unu.id } });
    expect(cleared?.workerId).toBeNull();
    expect(await assignAppointmentWorker(tenant.id, doi.id, first.worker.id)).toEqual({ ok: true });
  });

  it("refuses a worker from another business", async () => {
    const mine = await createTenant("Assign Mine");
    const other = await createTenant("Assign Other");
    const foreign = await createWorker(other.id, { customName: "Străin", role: "other", hours: week() });
    if (!foreign.ok) throw new Error("worker not created");
    const startsAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const appointment = await basePrisma.appointment.create({
      data: {
        tenantId: mine.id,
        clientName: "Client",
        clientPhone: "0722333444",
        startsAt,
        endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
      },
    });
    expect(await assignAppointmentWorker(mine.id, appointment.id, foreign.worker.id)).toEqual({
      ok: false,
      error: "missing",
    });
  });

  it("refuses a worker who is closed for any day of the stay", async () => {
    const tenant = await createTenant("Assign hours");
    const created = await createWorker(tenant.id, { customName: "Mara", role: "other", hours: week() });
    if (!created.ok) throw new Error("worker not created");

    const saturday = new Date("2026-12-19T10:00:00.000Z");
    const weekend = await basePrisma.appointment.create({
      data: {
        tenantId: tenant.id,
        clientName: "Weekend",
        clientPhone: "0722000010",
        startsAt: saturday,
        endsAt: new Date(saturday.getTime() + 30 * 60 * 1000),
      },
    });
    expect(await assignAppointmentWorker(tenant.id, weekend.id, created.worker.id)).toEqual({
      ok: false,
      error: "hours",
    });

    const evening = new Date("2026-12-21T18:00:00.000Z");
    const late = await basePrisma.appointment.create({
      data: {
        tenantId: tenant.id,
        clientName: "Late",
        clientPhone: "0722000011",
        startsAt: evening,
        endsAt: new Date(evening.getTime() + 30 * 60 * 1000),
      },
    });
    expect(await assignAppointmentWorker(tenant.id, late.id, created.worker.id)).toEqual({
      ok: false,
      error: "hours",
    });

    const friday = new Date("2026-12-18T10:00:00.000Z");
    const overSunday = await basePrisma.appointment.create({
      data: {
        tenantId: tenant.id,
        clientName: "Sunday",
        clientPhone: "0722000012",
        startsAt: friday,
        endsAt: new Date("2026-12-20T10:00:00.000Z"),
      },
    });
    expect(await assignAppointmentWorker(tenant.id, overSunday.id, created.worker.id)).toEqual({
      ok: false,
      error: "hours",
    });

    const tuesday = new Date("2026-12-22T10:00:00.000Z");
    const midweek = await basePrisma.appointment.create({
      data: {
        tenantId: tenant.id,
        clientName: "Midweek",
        clientPhone: "0722000013",
        startsAt: tuesday,
        endsAt: new Date("2026-12-23T10:00:00.000Z"),
      },
    });
    expect(await assignAppointmentWorker(tenant.id, midweek.id, created.worker.id)).toEqual({ ok: true });
  });

  it("shares the booking lock so an assignment and a new booking cannot both take the worker", async () => {
    const tenant = await createTenant("Assign race");
    const room = await createWorker(tenant.id, { customName: "Room", role: "other", hours: week() });
    const other = await createWorker(tenant.id, { customName: "Other", role: "other", hours: week() });
    if (!room.ok || !other.ok) throw new Error("workers not created");
    const startsAt = new Date("2026-12-22T11:00:00.000Z");
    const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
    const moving = await basePrisma.appointment.create({
      data: {
        tenantId: tenant.id,
        workerId: other.worker.id,
        clientName: "Moving",
        clientPhone: "0722000020",
        startsAt,
        endsAt,
      },
    });

    const assigned = assignAppointmentWorker(tenant.id, moving.id, room.worker.id);
    const booked = bookAppointment(tenant.id, {
      startsAt,
      endsAt,
      clientName: "Walk in",
      clientPhone: "0722000021",
      workerId: room.worker.id,
    }).then(
      () => ({ ok: true as const }),
      (error: unknown) => {
        if (error instanceof BookingConflictError) return { ok: false as const };
        throw error;
      },
    );
    const [left, right] = await Promise.all([assigned, booked]);
    expect([left.ok, right.ok].filter(Boolean)).toHaveLength(1);
  });
});

describe("slot length presets per business", () => {
  it("offers every 30-minute step from 30 minutes through 24 hours", () => {
    expect(BUSINESS_SLOT_PRESETS).toHaveLength(48);
    expect(BUSINESS_SLOT_PRESETS[0]).toBe(30);
    expect(BUSINESS_SLOT_PRESETS).toContain(90);
    expect(BUSINESS_SLOT_PRESETS).toContain(150);
    expect(BUSINESS_SLOT_PRESETS.at(-1)).toBe(24 * 60);
    expect(isBusinessSlotPreset(120)).toBe(true);
    expect(isBusinessSlotPreset(90)).toBe(true);
    expect(isBusinessSlotPreset(24 * 60)).toBe(true);
    expect(isBusinessSlotPreset(45)).toBe(false);
    expect(isBusinessSlotPreset(2 * 24 * 60)).toBe(false);
    // Older stored values stay accepted so a save does not break them.
    expect(isAcceptedSlotMinutes(45)).toBe(true);
    expect(isAcceptedSlotMinutes(180)).toBe(true);
    expect(isAcceptedSlotMinutes(7)).toBe(false);
  });

  it("maps an older value onto the nearest preset", () => {
    expect(normalizeSlotMinutes(60)).toBe(60);
    expect(normalizeSlotMinutes(15)).toBe(30);
    expect(normalizeSlotMinutes(90)).toBe(90);
    expect(normalizeSlotMinutes(45)).toBe(30);
    expect(normalizeSlotMinutes(24 * 60)).toBe(24 * 60);
    expect(normalizeSlotMinutes(null)).toBe(30);
  });

  it("saves the room role and a typed custom role", async () => {
    const tenant = await createTenant("Team Roles");
    const room = await createWorker(tenant.id, { customName: "101", role: "room", hours: week() });
    const custom = await createWorker(tenant.id, { customName: "Teren 1", role: "  Teren  ", hours: week() });
    const blank = await createWorker(tenant.id, { customName: "X", role: "   ", hours: week() });
    expect(room.ok && room.worker.role).toBe("room");
    expect(custom.ok && custom.worker.role).toBe("Teren");
    expect(blank).toEqual({ ok: false, error: "invalid" });
    if (!custom.ok) return;
    const edited = await updateWorker(tenant.id, custom.worker.id, {
      customName: "Teren 1",
      role: "Apartament",
      hours: week(),
    });
    expect(edited.ok && edited.worker.role).toBe("Apartament");
    const cleared = await updateWorker(tenant.id, custom.worker.id, {
      customName: "Teren 1",
      role: "other",
      hours: week(),
    });
    expect(cleared.ok && cleared.worker.role).toBe("other");
  });

  it("cuts the working day into slots of the chosen length", async () => {
    const tenant = await createTenant("Slot 180", { slotMinutes: 180 });
    const from = new Date(Date.now() + 24 * 60 * 60 * 1000);
    from.setUTCHours(0, 0, 0, 0);
    const slots = await getAvailableSlots(tenant.id, {
      from,
      to: new Date(from.getTime() + 24 * 60 * 60 * 1000),
      limit: 20,
    });
    const firstDay = slots.filter((slot) => slot.startsAt.getTime() < from.getTime() + 24 * 60 * 60 * 1000);
    const lengths = new Set(firstDay.map((slot) => (slot.endsAt.getTime() - slot.startsAt.getTime()) / 60_000));
    expect([...lengths]).toEqual([180]);
    // A 24-hour opening window fits eight 3-hour slots per day.
    expect(firstDay.length).toBe(8);
  });
});
