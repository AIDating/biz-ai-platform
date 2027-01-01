import { describe, expect, it } from "vitest";
import {
  availableWorkersForDay,
  bookingChannel,
  busyRangesForWorker,
  matchWorkerByText,
  parseBookingDay,
  planWorkerBooking,
  workerDisplayName,
  type WorkerOption,
} from "@/lib/booking-plan";

const felix = {
  id: "felix",
  position: 1,
  customName: "Felix",
  role: "doctor",
  hours: [{ dayOfWeek: 1, enabled: true, startMin: 9 * 60, endMin: 12 * 60 }],
};

const closed = {
  id: "radu",
  position: 2,
  customName: "Radu",
  role: "barber",
  hours: [{ dayOfWeek: 1, enabled: false, startMin: 9 * 60, endMin: 17 * 60 }],
};

describe("worker booking plan", () => {
  it("uses localized default names until a custom label is saved", () => {
    expect(workerDisplayName({ customName: "", position: 2 }, "ro")).toBe("Lucrător 2");
    expect(workerDisplayName({ customName: "", position: 2 }, "en")).toBe("Worker 2");
    expect(workerDisplayName({ customName: "mecanic Gicu", position: 3 }, "en")).toBe("mecanic Gicu");
  });

  it("lists only workers who are scheduled and not fully booked that day", () => {
    const now = new Date("2026-12-10T08:00:00.000Z");
    const open = availableWorkersForDay({
      workers: [felix, closed],
      day: "2026-12-14",
      timezone: "UTC",
      slotMinutes: 60,
      busyByWorkerId: {},
      now,
      locale: "en",
    });
    expect(open.map((worker) => worker.name)).toEqual(["Felix"]);
    expect(open[0]?.roleLabel).toBe("Doctor");

    const full = availableWorkersForDay({
      workers: [felix],
      day: "2026-12-14",
      timezone: "UTC",
      slotMinutes: 60,
      busyByWorkerId: {
        felix: [
          { startsAt: new Date("2026-12-14T09:00:00.000Z"), endsAt: new Date("2026-12-14T10:00:00.000Z") },
          { startsAt: new Date("2026-12-14T10:00:00.000Z"), endsAt: new Date("2026-12-14T11:00:00.000Z") },
          { startsAt: new Date("2026-12-14T11:00:00.000Z"), endsAt: new Date("2026-12-14T12:00:00.000Z") },
        ],
      },
      now,
      locale: "ro",
    });
    expect(full).toEqual([]);
  });

  it("counts an unassigned booking as busy for every worker", () => {
    const start = new Date("2026-12-14T09:00:00.000Z");
    const end = new Date("2026-12-14T10:00:00.000Z");
    const rows = [{ workerId: null, startsAt: start, endsAt: end }];
    expect(busyRangesForWorker("felix", rows)).toEqual([{ startsAt: start, endsAt: end }]);
    expect(busyRangesForWorker("radu", rows)).toEqual([{ startsAt: start, endsAt: end }]);
    const own = [{ workerId: "felix", startsAt: start, endsAt: end }];
    expect(busyRangesForWorker("radu", own)).toEqual([]);
  });

  it("matches a spoken name such as doctor Felix", () => {
    expect(matchWorkerByText("luni cu doctor Felix", [{ id: "felix", name: "Felix" }])).toBe("felix");
    expect(parseBookingDay("vreau luni", new Date("2026-12-10T08:00:00.000Z"), "UTC")).toBe("2026-12-14");
    expect(parseBookingDay("tomorrow", new Date("2026-12-10T08:00:00.000Z"), "UTC")).toBe("2026-12-11");
  });

  it("plans phone bookings with the same steps as chat", () => {
    const workers: WorkerOption[] = [
      { id: "felix", name: "Felix", role: "doctor", roleLabel: "Doctor", day: "2026-12-14" },
    ];
    const input = {
      hasWorkers: true,
      day: "2026-12-14",
      workerId: null,
      startsAt: null,
      workersForDay: workers,
    };
    const chat = planWorkerBooking({ ...input, channel: "web_widget" });
    const phone = planWorkerBooking({ ...input, channel: "phone" });
    expect(phone.action).toBe("choose_worker");
    expect(phone).toEqual({ ...chat, channel: "phone" });
    expect(bookingChannel("phone")).toBe("phone");
    expect(bookingChannel("web_widget")).toBe("web_widget");
    const chosen = planWorkerBooking({ ...input, channel: "phone", workerId: "felix" });
    expect(chosen).toEqual({ channel: "phone", action: "worker_slots", day: "2026-12-14", workerId: "felix" });
    const plain = planWorkerBooking({
      channel: "phone",
      hasWorkers: false,
      day: null,
      workerId: null,
      startsAt: null,
      workersForDay: [],
    });
    expect(plain.action).toBe("business_slots");
  });
});
