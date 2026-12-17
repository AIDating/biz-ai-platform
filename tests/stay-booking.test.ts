import { describe, expect, it } from "vitest";
import { bookAppointment, bookRequestedSlot, bookStay, BookingConflictError, SlotUnavailableError } from "@/lib/booking";
import { buildWeek } from "@/lib/calendar";
import { basePrisma } from "@/lib/db";
import { DAY_MINUTES } from "@/lib/stay";
import { zonedParts, zonedWallTime } from "@/lib/time";
import { createTenant } from "./helpers";

const monday = new Date("2026-12-21T10:00:00.000Z");

function afterDays(start: Date, days: number) {
  return new Date(start.getTime() + days * DAY_MINUTES * 60_000);
}

describe("multi-day bookings", () => {
  it("stores a 24-hour stay and each length from 1 to 7 days, and rejects 8 days", async () => {
    const tenant = await createTenant("Hotel nights");
    for (const days of [1, 2, 3, 4, 5, 6, 7]) {
      const startsAt = afterDays(monday, (days - 1) * 8);
      const booked = await bookAppointment(tenant.id, {
        startsAt,
        endsAt: afterDays(startsAt, days),
        clientName: `Guest ${days}`,
      });
      expect(booked.endsAt.getTime() - booked.startsAt.getTime()).toBe(days * DAY_MINUTES * 60_000);
    }
    await expect(
      bookAppointment(tenant.id, {
        startsAt: afterDays(monday, 80),
        endsAt: afterDays(monday, 88),
        clientName: "Too long",
      }),
    ).rejects.toBeInstanceOf(SlotUnavailableError);
  });

  it("keeps 30-minute steps and an overnight visit under 24 hours bookable when the day is open", async () => {
    const tenant = await createTenant("Salon lengths");
    for (const [index, minutes] of [30, 60, 90, 150, 12 * 60, 20 * 60, 1410].entries()) {
      const startsAt = new Date(monday.getTime() + index * DAY_MINUTES * 60_000);
      const booked = await bookStay(tenant.id, {
        startsAt,
        endsAt: new Date(startsAt.getTime() + minutes * 60_000),
        clientName: `${minutes} min`,
        allowPast: true,
      });
      expect(booked.endsAt.getTime() - booked.startsAt.getTime()).toBe(minutes * 60_000);
    }
  });

  it("rejects a second stay that overlaps any day, including another worker's room and an unassigned booking", async () => {
    const tenant = await createTenant("Overlap hotel");
    const roomA = await basePrisma.worker.create({
      data: { tenantId: tenant.id, position: 1, role: "other", customName: "Room A" },
    });
    const roomB = await basePrisma.worker.create({
      data: { tenantId: tenant.id, position: 2, role: "other", customName: "Room B" },
    });
    await bookAppointment(tenant.id, {
      startsAt: monday,
      endsAt: afterDays(monday, 3),
      clientName: "Ana",
      workerId: roomA.id,
    });
    await bookAppointment(tenant.id, {
      startsAt: afterDays(monday, 1),
      endsAt: afterDays(monday, 2),
      clientName: "Bea",
      workerId: roomB.id,
    });
    await expect(
      bookAppointment(tenant.id, {
        startsAt: afterDays(monday, 2),
        endsAt: afterDays(monday, 4),
        clientName: "Cia",
        workerId: roomA.id,
      }),
    ).rejects.toBeInstanceOf(BookingConflictError);
    await expect(
      bookAppointment(tenant.id, {
        startsAt: afterDays(monday, 1),
        endsAt: afterDays(monday, 2),
        clientName: "Dan",
      }),
    ).rejects.toBeInstanceOf(BookingConflictError);
    const checkout = await bookAppointment(tenant.id, {
      startsAt: afterDays(monday, 3),
      endsAt: afterDays(monday, 4),
      clientName: "Eva",
      workerId: roomA.id,
    });
    expect(checkout.startsAt.toISOString()).toBe(afterDays(monday, 3).toISOString());
  });

  it("requires check-in and check-out inside opening hours and refuses a closed day in the middle", async () => {
    const tenant = await createTenant("Reception hours");
    await basePrisma.availabilityRule.updateMany({
      where: { tenantId: tenant.id },
      data: { startMin: 9 * 60, endMin: 17 * 60, enabled: true },
    });
    await basePrisma.availabilityRule.updateMany({
      where: { tenantId: tenant.id, dayOfWeek: 0 },
      data: { enabled: false },
    });
    const friday = new Date("2026-12-18T10:00:00.000Z");
    const day = await bookStay(tenant.id, {
      startsAt: friday,
      endsAt: afterDays(friday, 1),
      clientName: "One night",
      allowPast: true,
    });
    expect(day.endsAt.toISOString()).toBe(afterDays(friday, 1).toISOString());
    await expect(
      bookStay(tenant.id, {
        startsAt: friday,
        endsAt: afterDays(friday, 3),
        clientName: "Over Sunday",
        allowPast: true,
      }),
    ).rejects.toBeInstanceOf(SlotUnavailableError);
    await expect(
      bookStay(tenant.id, {
        startsAt: new Date("2026-12-18T16:00:00.000Z"),
        endsAt: new Date("2026-12-18T18:00:00.000Z"),
        clientName: "Past close",
        allowPast: true,
      }),
    ).rejects.toBeInstanceOf(SlotUnavailableError);
    await expect(
      bookStay(tenant.id, {
        startsAt: new Date("2026-12-18T18:00:00.000Z"),
        endsAt: afterDays(new Date("2026-12-18T18:00:00.000Z"), 1),
        clientName: "Late check-in",
        allowPast: true,
      }),
    ).rejects.toBeInstanceOf(SlotUnavailableError);
    await expect(
      bookStay(tenant.id, {
        startsAt: friday,
        endsAt: new Date(friday.getTime() + 12 * 60 * 60_000),
        clientName: "Twelve hours past close",
        allowPast: true,
      }),
    ).rejects.toBeInstanceOf(SlotUnavailableError);
    await expect(
      bookStay(tenant.id, {
        startsAt: friday,
        endsAt: new Date(friday.getTime() + 20 * 60 * 60_000),
        clientName: "Twenty hours, checkout before opening",
        allowPast: true,
      }),
    ).rejects.toBeInstanceOf(SlotUnavailableError);
  });

  it("shows a multi-day stay on every day it covers and blocks those slots", async () => {
    const tenant = await createTenant("Calendar stay", { slotMinutes: 30 });
    await bookAppointment(tenant.id, {
      startsAt: monday,
      endsAt: afterDays(monday, 3),
      clientName: "Hotel Ana",
    });
    const week = await buildWeek(tenant.id, "2026-12-21", "en");
    expect(week).not.toBeNull();
    const days = week!.days;
    expect(days[0]?.stays.map((stay) => stay.clientName)).toEqual(["Hotel Ana"]);
    expect(days[0]?.stays[0]?.continues).toBe(false);
    expect(days[0]?.stays[0]?.stayLabel).toContain("3 days");
    expect(days[1]?.stays[0]?.continues).toBe(true);
    expect(days[2]?.stays[0]?.continues).toBe(true);
    expect(days[3]?.stays.map((stay) => stay.clientName)).toEqual(["Hotel Ana"]);
    expect(days[4]?.stays).toEqual([]);
    const mondaySlots = days[0]?.slots ?? [];
    expect(mondaySlots.some((slot) => slot.startsAt === monday.toISOString())).toBe(false);
    expect(mondaySlots.some((slot) => slot.startsAt === "2026-12-21T09:30:00.000Z")).toBe(true);
    const romanian = await buildWeek(tenant.id, "2026-12-21", "ro");
    expect(romanian?.days[0]?.stays[0]?.stayLabel).toContain("3 zile");
  });

  it("uses a worker's own hours for a stay", async () => {
    const tenant = await createTenant("Worker stay");
    const worker = await basePrisma.worker.create({
      data: {
        tenantId: tenant.id,
        position: 1,
        role: "other",
        hours: {
          create: {
            tenantId: tenant.id,
            dayOfWeek: 5,
            startMin: 9 * 60,
            endMin: 17 * 60,
            enabled: true,
          },
        },
      },
    });
    const friday = new Date("2026-12-18T10:00:00.000Z");
    const booked = await bookStay(tenant.id, {
      startsAt: friday,
      endsAt: new Date("2026-12-18T11:00:00.000Z"),
      clientName: "Friday hour",
      workerId: worker.id,
      allowPast: true,
    });
    expect(booked.workerId).toBe(worker.id);
    await expect(
      bookStay(tenant.id, {
        startsAt: friday,
        endsAt: afterDays(friday, 1),
        clientName: "Into Saturday",
        workerId: worker.id,
        allowPast: true,
      }),
    ).rejects.toBeInstanceOf(SlotUnavailableError);
  });

  it("books 1 and 7 local days across a daylight-saving change", async () => {
    const tenant = await createTenant("London hotel");
    await basePrisma.agentProfile.updateMany({
      where: { tenantId: tenant.id },
      data: { timezone: "Europe/London" },
    });
    await basePrisma.availabilityRule.updateMany({
      where: { tenantId: tenant.id },
      data: { startMin: 9 * 60, endMin: 17 * 60 },
    });

    const springIn = zonedWallTime(2026, 3, 28, 16, 30, "Europe/London");
    const spring = await bookRequestedSlot(tenant.id, {
      startsAt: springIn,
      endsAt: springIn,
      clientName: "Spring guest",
      stayDays: 1,
      allowPast: true,
    });
    expect(zonedParts(spring.endsAt, "Europe/London")).toMatchObject({ month: 3, day: 29, hour: 16, minute: 30 });

    const autumnIn = zonedWallTime(2026, 10, 24, 10, 0, "Europe/London");
    const autumn = await bookRequestedSlot(tenant.id, {
      startsAt: autumnIn,
      endsAt: autumnIn,
      clientName: "Autumn guest",
      stayDays: 7,
      allowPast: true,
    });
    expect(zonedParts(autumn.endsAt, "Europe/London")).toMatchObject({ month: 10, day: 31, hour: 10, minute: 0 });
    expect(autumn.endsAt.getTime() - autumn.startsAt.getTime()).toBe((7 * DAY_MINUTES + 60) * 60_000);
  });

  it("saves a legacy 5-minute appointment when the length is unchanged and rejects a new short length", async () => {
    const tenant = await createTenant("Legacy short");
    const startsAt = monday;
    const endsAt = new Date(startsAt.getTime() + 5 * 60_000);
    const created = await basePrisma.appointment.create({
      data: {
        tenantId: tenant.id,
        clientName: "Ana",
        clientPhone: "0722000000",
        startsAt,
        endsAt,
        service: "Scurt",
      },
    });
    const saved = await bookStay(tenant.id, {
      startsAt,
      endsAt,
      clientName: "Ana Pop",
      clientPhone: "0722000000",
      service: "Scurt",
      ignoreAppointmentId: created.id,
      allowPast: true,
      keepLegacyDuration: true,
    });
    expect(saved?.clientName).toBe("Ana Pop");
    expect(saved && saved.endsAt.getTime() - saved.startsAt.getTime()).toBe(5 * 60_000);
    await expect(
      bookStay(tenant.id, {
        startsAt,
        endsAt: new Date(startsAt.getTime() + 7 * 60_000),
        clientName: "Ana",
        clientPhone: "0722000000",
        ignoreAppointmentId: created.id,
        allowPast: true,
      }),
    ).rejects.toBeInstanceOf(SlotUnavailableError);
  });
});
