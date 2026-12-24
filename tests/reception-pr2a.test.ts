import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import {
  CALENDAR_COLOR_MODE,
  appointmentBlockColors,
  hashServiceColorIndex,
} from "@/lib/appointments";
import { buildDay, snapMinutesToSlot, type BuildDayInput } from "@/lib/calendar-day";
import type { CalendarAppointment } from "@/lib/calendar";
import { categorizeTodayBoard, type TodayBoardSource } from "@/lib/today";
import { zonedWallTime } from "@/lib/time";

const TZ = "Europe/Bucharest";

function appointment(partial: Partial<CalendarAppointment> & Pick<CalendarAppointment, "id" | "startsAt" | "endsAt">): CalendarAppointment {
  return {
    clientName: "Client",
    clientPhone: "0700000000",
    clientEmail: "",
    service: "Consultație",
    notes: "",
    status: "confirmed",
    paymentStatus: "unpaid",
    bufferMinutes: 0,
    busyUntil: partial.endsAt,
    busyUntilLabel: "10:30",
    workerId: null,
    workerName: "",
    stayLabel: "",
    stayDays: null,
    ...partial,
  };
}

function dayInput(overrides: Partial<BuildDayInput> = {}): BuildDayInput {
  const start = zonedWallTime(2026, 12, 24, 10, 0, TZ);
  const end = zonedWallTime(2026, 12, 24, 10, 45, TZ);
  return {
    date: "2026-12-24",
    timezone: TZ,
    locale: "ro",
    slotMinutes: 30,
    openings: [{ dayOfWeek: 4, enabled: true, startMin: 9 * 60, endMin: 18 * 60 }],
    workers: [
      { id: "w1", name: "Dr. Ana" },
      { id: "w2", name: "Dr. Mihai" },
    ],
    appointments: [
      appointment({
        id: "a1",
        clientName: "Ioana",
        workerId: "w1",
        workerName: "Dr. Ana",
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        busyUntil: end.toISOString(),
        status: "booked",
        bufferMinutes: 15,
      }),
      appointment({
        id: "a2",
        clientName: "Radu",
        workerId: null,
        startsAt: zonedWallTime(2026, 12, 24, 11, 0, TZ).toISOString(),
        endsAt: zonedWallTime(2026, 12, 24, 11, 30, TZ).toISOString(),
        busyUntil: zonedWallTime(2026, 12, 24, 11, 30, TZ).toISOString(),
        status: "confirmed",
      }),
    ],
    unassignedLabel: "Nealocat",
    now: zonedWallTime(2026, 12, 24, 9, 0, TZ),
    ...overrides,
  };
}

describe("calendar block colors", () => {
  it("defaults to status colors and can switch to a stable service palette", () => {
    expect(CALENDAR_COLOR_MODE).toBe("status");
    const booked = appointmentBlockColors({ status: "booked", service: "Tuns" });
    const confirmed = appointmentBlockColors({ status: "confirmed", service: "Tuns" });
    expect(booked.borderClass).toContain("amber");
    expect(confirmed.borderClass).toContain("sky");
    expect(booked.borderClass).not.toBe(confirmed.borderClass);

    const serviceA = appointmentBlockColors({ status: "booked", service: "Tuns", mode: "service" });
    const serviceAAgain = appointmentBlockColors({ status: "completed", service: "Tuns", mode: "service" });
    const serviceB = appointmentBlockColors({ status: "booked", service: "Vopsit", mode: "service" });
    expect(serviceA).toEqual(serviceAAgain);
    expect(hashServiceColorIndex("Tuns")).toBe(hashServiceColorIndex("tuns"));
    expect(serviceA.borderClass === serviceB.borderClass && serviceA.blockClass === serviceB.blockClass).toBe(false);
  });
});

describe("buildDay worker columns and positioning", () => {
  it("builds an opening-hours axis, worker columns, and an Unassigned column", () => {
    const day = buildDay(dayInput());
    expect(day.closed).toBe(false);
    expect(day.axisStartMin).toBe(9 * 60);
    expect(day.axisEndMin).toBe(18 * 60);
    expect(day.ticks[0]?.label).toBe("09:00");
    expect(day.ticks.some((tick) => tick.label === "10:00")).toBe(true);
    expect(day.columns.map((column) => column.name)).toEqual(["Dr. Ana", "Dr. Mihai", "Nealocat"]);
    expect(day.columns[0]?.appointments.map((item) => item.id)).toEqual(["a1"]);
    expect(day.columns[1]?.appointments).toEqual([]);
    expect(day.columns[2]?.appointments.map((item) => item.id)).toEqual(["a2"]);
  });

  it("positions a 10:00–10:45 block on the 09:00–18:00 axis", () => {
    const day = buildDay(dayInput());
    const block = day.columns[0]?.appointments[0];
    expect(block).toBeTruthy();
    expect(block?.startMin).toBe(10 * 60);
    expect(block?.endMin).toBe(10 * 60 + 45);
    expect(block?.topPct).toBeCloseTo(((10 * 60 - 9 * 60) / (9 * 60)) * 100, 5);
    expect(block?.heightPct).toBeCloseTo((45 / (9 * 60)) * 100, 5);
    expect(block?.bufferMinutes).toBe(15);
    expect(block?.status).toBe("booked");
  });

  it("snaps drag targets onto the slot grid", () => {
    expect(snapMinutesToSlot(10 * 60 + 14, 9 * 60, 30, 18 * 60)).toBe(10 * 60);
    expect(snapMinutesToSlot(10 * 60 + 16, 9 * 60, 30, 18 * 60)).toBe(10 * 60 + 30);
  });
});

describe("loadTodayBoard categorization", () => {
  const now = zonedWallTime(2026, 12, 24, 12, 0, TZ);

  function row(partial: Partial<TodayBoardSource> & Pick<TodayBoardSource, "id" | "startsAt" | "endsAt" | "status">): TodayBoardSource {
    return {
      clientName: partial.id,
      service: "Consultație",
      workerId: "w1",
      workerName: "Dr. Ana",
      paymentStatus: "unpaid",
      bufferMinutes: 10,
      ...partial,
    };
  }

  it("splits timeline, upcoming arrivals, unconfirmed, and unpaid completed/past rows", () => {
    const categorized = categorizeTodayBoard(
      [
        row({
          id: "past-unpaid",
          status: "completed",
          paymentStatus: "unpaid",
          startsAt: zonedWallTime(2026, 12, 24, 9, 0, TZ),
          endsAt: zonedWallTime(2026, 12, 24, 9, 30, TZ),
        }),
        row({
          id: "in-progress",
          status: "in_progress",
          startsAt: zonedWallTime(2026, 12, 24, 11, 30, TZ),
          endsAt: zonedWallTime(2026, 12, 24, 12, 30, TZ),
        }),
        row({
          id: "needs-confirm",
          status: "booked",
          startsAt: zonedWallTime(2026, 12, 24, 14, 0, TZ),
          endsAt: zonedWallTime(2026, 12, 24, 14, 30, TZ),
        }),
        row({
          id: "confirmed-later",
          status: "confirmed",
          paymentStatus: "paid",
          startsAt: zonedWallTime(2026, 12, 24, 16, 0, TZ),
          endsAt: zonedWallTime(2026, 12, 24, 16, 45, TZ),
        }),
        row({
          id: "cancelled",
          status: "cancelled",
          startsAt: zonedWallTime(2026, 12, 24, 15, 0, TZ),
          endsAt: zonedWallTime(2026, 12, 24, 15, 30, TZ),
        }),
      ],
      now,
    );

    expect(categorized.timeline.map((item) => item.id)).toEqual([
      "past-unpaid",
      "in-progress",
      "needs-confirm",
      "confirmed-later",
    ]);
    expect(categorized.arrivals.map((item) => item.id)).toEqual(["needs-confirm", "confirmed-later"]);
    expect(categorized.unconfirmed.map((item) => item.id)).toEqual(["needs-confirm"]);
    expect(categorized.unpaid.map((item) => item.id)).toEqual(["past-unpaid"]);
    expect(categorized.timeline[0]?.bufferMinutes).toBe(10);
    expect(categorized.timeline[0]?.workerName).toBe("Dr. Ana");
  });
});

describe("PR 2A copy", () => {
  it("adds Day/Week/Today and reception action labels in Romanian and English", () => {
    expect(ro.appointments.viewDay).toBe("Zi");
    expect(en.appointments.viewDay).toBe("Day");
    expect(ro.appointments.viewWeek).toBe("Săptămână");
    expect(en.appointments.viewWeek).toBe("Week");
    expect(ro.appointments.viewToday).toBe("Astăzi");
    expect(en.appointments.viewToday).toBe("Today");
    expect(ro.appointments.workerUnassigned).toBe("Nealocat");
    expect(ro.dash.todayTitle).toBe("Astăzi");
    expect(en.dash.todayTitle).toBe("Today");
    expect(ro.dash.confirmAppointment).toBe("Confirmă");
    expect(en.dash.confirmAppointment).toBe("Confirm");
    expect(ro.dash.startAppointment).toBe("În desfășurare");
    expect(en.dash.completeAppointment).toBe("Completed");
  });
});
