import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import {
  ACTIVE_TODAY_APPOINTMENT_STATUSES,
  APPOINTMENT_PAYMENT_STATUSES,
  APPOINTMENT_STATUSES,
  BLOCKING_APPOINTMENT_STATUSES,
  NON_BLOCKING_APPOINTMENT_STATUSES,
  allowedStatusTransitions,
  canTransitionAppointmentStatus,
  effectiveBusyUntil,
  findClashingAppointment,
  findServiceBufferMinutes,
  formatConflictTimeRange,
  isAppointmentPaymentStatus,
  isAppointmentStatus,
  normalizeAppointmentStatus,
  normalizePaymentStatus,
  parseBufferMinutes,
  resolveAppointmentBuffer,
  resolveListingBufferMinutes,
  statusBlocksSlot,
  statusCountsAsTodayActive,
  statusReopensSlot,
  togglePaymentStatus,
  type BusyAppointmentRow,
} from "@/lib/appointments";
import {
  appointmentClashWhere,
  busyRangesForWorker,
  findAvailableWorkersForRange,
  type WorkerSchedule,
} from "@/lib/booking-plan";
import {
  parseServices,
  serializeServices,
  servicesFromLocaleForm,
  upsertServiceList,
} from "@/lib/services";
import { visitCardBelongsOnDay, visitCardPlacementOnDay } from "@/lib/calendar";
import { generateSlots, listingQueryEnd } from "@/lib/slots";
import { DAY_MINUTES } from "@/lib/stay";
import { zonedWallTimeIfValid } from "@/lib/time";

const mondayOpen = (startHour: number, endHour: number) => [
  { dayOfWeek: 1, enabled: true, startMin: startHour * 60, endMin: endHour * 60 },
];

describe("appointment workflow statuses and payment states", () => {
  it("defines all workflow statuses and maps booked to Nou / New", () => {
    expect(APPOINTMENT_STATUSES).toEqual([
      "booked",
      "confirmed",
      "in_progress",
      "completed",
      "cancelled",
      "no_show",
    ]);
    expect(ro.status.booked).toBe("Nou");
    expect(en.status.booked).toBe("New");
    for (const status of APPOINTMENT_STATUSES) {
      expect(isAppointmentStatus(status)).toBe(true);
      expect(ro.status[status]).toBeTruthy();
      expect(en.status[status]).toBeTruthy();
    }
    expect(isAppointmentStatus("unknown")).toBe(false);
    expect(normalizeAppointmentStatus("unknown")).toBe("booked");
  });

  it("marks only cancelled and no_show as slot-freeing and counts active statuses for today", () => {
    expect(NON_BLOCKING_APPOINTMENT_STATUSES).toEqual(["cancelled", "no_show"]);
    expect(BLOCKING_APPOINTMENT_STATUSES).toEqual(["booked", "confirmed", "in_progress", "completed"]);
    expect(ACTIVE_TODAY_APPOINTMENT_STATUSES).toEqual(["booked", "confirmed", "in_progress", "completed"]);

    expect(statusBlocksSlot("cancelled")).toBe(false);
    expect(statusBlocksSlot("no_show")).toBe(false);
    expect(statusBlocksSlot("booked")).toBe(true);
    expect(statusBlocksSlot("confirmed")).toBe(true);
    expect(statusBlocksSlot("in_progress")).toBe(true);
    expect(statusBlocksSlot("completed")).toBe(true);
    // Future custom TEXT statuses stay slot-blocking by default for safety.
    expect(statusBlocksSlot("arrived")).toBe(true);

    expect(statusCountsAsTodayActive("booked")).toBe(true);
    expect(statusCountsAsTodayActive("confirmed")).toBe(true);
    expect(statusCountsAsTodayActive("in_progress")).toBe(true);
    expect(statusCountsAsTodayActive("completed")).toBe(true);
    expect(statusCountsAsTodayActive("cancelled")).toBe(false);
    expect(statusCountsAsTodayActive("no_show")).toBe(false);
  });

  it("enforces transitions and identifies when a transition reopens a freed slot", () => {
    expect(canTransitionAppointmentStatus("booked", "confirmed")).toBe(true);
    expect(canTransitionAppointmentStatus("booked", "no_show")).toBe(true);
    expect(canTransitionAppointmentStatus("confirmed", "in_progress")).toBe(true);
    expect(canTransitionAppointmentStatus("in_progress", "completed")).toBe(true);
    expect(canTransitionAppointmentStatus("completed", "no_show")).toBe(false);
    expect(canTransitionAppointmentStatus("completed", "booked")).toBe(true);
    expect(canTransitionAppointmentStatus("cancelled", "booked")).toBe(true);
    expect(canTransitionAppointmentStatus("no_show", "confirmed")).toBe(true);
    expect(canTransitionAppointmentStatus("confirmed", "confirmed")).toBe(true);
    expect(allowedStatusTransitions("cancelled")).toEqual(["booked", "confirmed"]);

    expect(statusReopensSlot("cancelled", "booked")).toBe(true);
    expect(statusReopensSlot("no_show", "confirmed")).toBe(true);
    expect(statusReopensSlot("booked", "confirmed")).toBe(false);
    expect(statusReopensSlot("booked", "cancelled")).toBe(false);
  });

  it("handles unpaid/paid payment states and localization", () => {
    expect(APPOINTMENT_PAYMENT_STATUSES).toEqual(["unpaid", "paid"]);
    expect(isAppointmentPaymentStatus("paid")).toBe(true);
    expect(isAppointmentPaymentStatus("unpaid")).toBe(true);
    expect(isAppointmentPaymentStatus("refunded")).toBe(false);
    expect(normalizePaymentStatus("paid")).toBe("paid");
    expect(normalizePaymentStatus("anything_else")).toBe("unpaid");
    expect(togglePaymentStatus("unpaid")).toBe("paid");
    expect(togglePaymentStatus("paid")).toBe("unpaid");
    expect(ro.paymentStatus).toEqual({ unpaid: "Neplătit", paid: "Plătit" });
    expect(en.paymentStatus).toEqual({ unpaid: "Unpaid", paid: "Paid" });
  });
});

describe("post-service buffer math and busyUntil rules", () => {
  it("computes busyUntil from explicit, service, or business default buffer", () => {
    const startsAt = new Date("2026-12-21T10:00:00.000Z");
    const endsAt = new Date("2026-12-21T10:30:00.000Z");

    expect(
      resolveAppointmentBuffer({ startsAt, endsAt, timeZone: "UTC", defaultBufferMinutes: 15 }),
    ).toEqual({
      bufferMinutes: 15,
      busyUntil: new Date("2026-12-21T10:45:00.000Z"),
    });

    // Service override (including explicit 0) takes precedence over business default.
    expect(
      resolveAppointmentBuffer({
        startsAt,
        endsAt,
        timeZone: "UTC",
        defaultBufferMinutes: 15,
        serviceBufferMinutes: 0,
      }),
    ).toEqual({
      bufferMinutes: 0,
      busyUntil: endsAt,
    });

    expect(
      resolveAppointmentBuffer({
        startsAt,
        endsAt,
        timeZone: "UTC",
        defaultBufferMinutes: 15,
        serviceBufferMinutes: 30,
      }),
    ).toEqual({
      bufferMinutes: 30,
      busyUntil: new Date("2026-12-21T11:00:00.000Z"),
    });

    expect(
      resolveAppointmentBuffer({
        startsAt,
        endsAt,
        timeZone: "UTC",
        defaultBufferMinutes: 15,
        serviceBufferMinutes: 30,
        explicitBufferMinutes: 5,
      }),
    ).toEqual({
      bufferMinutes: 5,
      busyUntil: new Date("2026-12-21T10:35:00.000Z"),
    });
  });

  it("skips post-service buffer for 1-day and multi-day stays", () => {
    const checkIn = new Date("2026-12-21T14:00:00.000Z");
    const oneDayOut = new Date(checkIn.getTime() + DAY_MINUTES * 60_000);
    const threeDaysOut = new Date(checkIn.getTime() + 3 * DAY_MINUTES * 60_000);

    expect(
      resolveAppointmentBuffer({
        startsAt: checkIn,
        endsAt: oneDayOut,
        timeZone: "UTC",
        defaultBufferMinutes: 15,
        serviceBufferMinutes: 30,
      }),
    ).toEqual({ bufferMinutes: 0, busyUntil: oneDayOut });

    expect(
      resolveAppointmentBuffer({
        startsAt: checkIn,
        endsAt: threeDaysOut,
        timeZone: "UTC",
        defaultBufferMinutes: 20,
      }),
    ).toEqual({ bufferMinutes: 0, busyUntil: threeDaysOut });
  });

  it("falls back to endsAt when busyUntil is null (existing legacy rows)", () => {
    const endsAt = new Date("2026-12-21T10:30:00.000Z");
    const busyUntil = new Date("2026-12-21T10:45:00.000Z");
    expect(effectiveBusyUntil({ endsAt, busyUntil: null })).toEqual(endsAt);
    expect(effectiveBusyUntil({ endsAt, busyUntil: undefined })).toEqual(endsAt);
    expect(effectiveBusyUntil({ endsAt, busyUntil })).toEqual(busyUntil);
  });

  it("round-trips optional per-service bufferMin in servicesJson without breaking existing entries", () => {
    expect(parseBufferMinutes(15)).toBe(15);
    expect(parseBufferMinutes(0)).toBe(0);
    expect(parseBufferMinutes(180)).toBe(180);
    expect(parseBufferMinutes(181)).toBeNull();
    expect(parseBufferMinutes(-5)).toBeNull();
    expect(parseBufferMinutes("15.5")).toBeNull();

    const json = serializeServices([
      { name: "Tuns", durationMin: 30, bufferMin: 15, price: 100, currency: "RON", note: "" },
      { name: "Consult", durationMin: 30, price: 50, currency: "RON", note: "" },
    ]);
    const parsed = parseServices(json);
    expect(parsed[0]?.bufferMin).toBe(15);
    expect(parsed[1]?.bufferMin).toBeUndefined();
    expect(findServiceBufferMinutes(parsed, "tuns")).toBe(15);
    expect(findServiceBufferMinutes(parsed, "Consult")).toBeNull();

    const formBuilt = servicesFromLocaleForm({
      locale: "ro",
      names: ["Tuns"],
      durations: ["30"],
      buffers: ["10"],
      prices: ["100"],
      notes: [""],
      touched: ["1"],
      isNew: ["1"],
      sourcePrices: [""],
      sourceCurrencies: ["RON"],
    });
    expect(formBuilt.ok).toBe(true);
    if (formBuilt.ok) expect(formBuilt.services[0]?.bufferMin).toBe(10);

    const upserted = upsertServiceList(parsed, { name: "Consult", bufferMin: 20 });
    expect(upserted.ok).toBe(true);
    if (upserted.ok) expect(upserted.services[1]?.bufferMin).toBe(20);
  });
});

describe("slot availability, clash queries, and buffer alignment", () => {
  it("excludes both cancelled and no_show from clash queries and busy ranges", () => {
    const start = new Date("2026-12-21T10:00:00.000Z");
    const end = new Date("2026-12-21T10:30:00.000Z");
    const busyUntil = new Date("2026-12-21T10:45:00.000Z");

    const where = appointmentClashWhere({
      tenantId: "t1",
      startsAt: start,
      endsAt: end,
      busyUntil,
      workerId: "w1",
      ignoreId: "a0",
    });
    expect(where.status).toEqual({ notIn: ["cancelled", "no_show"] });
    expect(where.id).toEqual({ not: "a0" });
    expect(where.AND).toHaveLength(2);

    const rows = [
      { workerId: "w1", startsAt: start, endsAt: end, busyUntil, status: "confirmed" },
      { workerId: "w1", startsAt: start, endsAt: end, busyUntil, status: "no_show" },
      { workerId: "w1", startsAt: start, endsAt: end, busyUntil, status: "cancelled" },
    ];
    expect(busyRangesForWorker("w1", rows)).toEqual([{ startsAt: start, endsAt: busyUntil }]);
  });

  it("blocks buffer-overlapping slots while keeping closing-hour checks aligned with endsAt", () => {
    const from = new Date("2026-12-21T00:00:00.000Z");
    const to = new Date("2026-12-22T00:00:00.000Z");
    const slots = generateSlots({
      from,
      to,
      timezone: "UTC",
      slotMinutes: 30,
      bufferMinutes: 15,
      openings: mondayOpen(9, 11),
      busy: [
        {
          // 09:00-09:30 appointment with 15 min buffer -> busy until 09:45
          startsAt: new Date("2026-12-21T09:00:00.000Z"),
          endsAt: new Date("2026-12-21T09:45:00.000Z"),
        },
      ],
      now: new Date("2026-12-20T00:00:00.000Z"),
    });
    // 09:00 and 09:30 overlap [09:00, 09:45]; 10:00 and 10:30 remain free.
    // Crucially, 10:30-11:00 (busyUntil 11:15) is still offered because endsAt (11:00) fits closing time (11:00).
    expect(slots.map((slot) => slot.startsAt.toISOString())).toEqual([
      "2026-12-21T10:00:00.000Z",
      "2026-12-21T10:30:00.000Z",
    ]);

    // A candidate slot whose own buffer would collide with a following appointment is also blocked.
    const beforeLater = generateSlots({
      from,
      to,
      timezone: "UTC",
      slotMinutes: 30,
      bufferMinutes: 15,
      openings: mondayOpen(9, 11),
      busy: [
        {
          startsAt: new Date("2026-12-21T10:00:00.000Z"),
          endsAt: new Date("2026-12-21T10:45:00.000Z"),
        },
      ],
      now: new Date("2026-12-20T00:00:00.000Z"),
    });
    // 09:30-10:00 + 15m buffer = 10:15, which overlaps the 10:00 booking. Only 09:00 is free.
    expect(beforeLater.map((slot) => slot.startsAt.toISOString())).toEqual([
      "2026-12-21T09:00:00.000Z",
    ]);
  });
});

describe("free-worker conflict suggestions", () => {
  const workers: WorkerSchedule[] = [
    { id: "mihai", position: 1, customName: "Mihai", role: "barber", hours: mondayOpen(9, 17) },
    { id: "vlad", position: 2, customName: "Vlad", role: "barber", hours: mondayOpen(9, 17) },
    { id: "elena", position: 3, customName: "Elena", role: "doctor", hours: mondayOpen(12, 17) },
    { id: "ana", position: 4, customName: "Ana", role: "barber", hours: mondayOpen(9, 17) },
  ];

  const busyAppointments: BusyAppointmentRow[] = [
    {
      id: "a1",
      clientName: "Ion Pop",
      service: "Tuns",
      startsAt: new Date("2026-12-21T10:00:00.000Z"),
      endsAt: new Date("2026-12-21T10:30:00.000Z"),
      busyUntil: new Date("2026-12-21T10:45:00.000Z"),
      bufferMinutes: 15,
      workerId: "mihai",
      status: "confirmed",
    },
    {
      id: "a2",
      clientName: "Maria",
      service: "Tuns",
      startsAt: new Date("2026-12-21T10:30:00.000Z"),
      endsAt: new Date("2026-12-21T11:00:00.000Z"),
      busyUntil: new Date("2026-12-21T11:00:00.000Z"),
      bufferMinutes: 0,
      workerId: "vlad",
      status: "no_show",
    },
  ];

  it("names the buffer clash and lists only truly free workers inside opening hours", () => {
    const startsAt = new Date("2026-12-21T10:30:00.000Z");
    const endsAt = new Date("2026-12-21T11:00:00.000Z");
    const busyUntil = new Date("2026-12-21T11:15:00.000Z");

    const clash = findClashingAppointment({
      busyAppointments,
      startsAt,
      busyUntil,
      workerId: "mihai",
    });
    expect(clash?.id).toBe("a1");
    expect(formatConflictTimeRange(clash!, "UTC", "en")).toEqual({
      timeRange: "10:00–10:45",
      includesBuffer: true,
    });

    const free = findAvailableWorkersForRange({
      workers,
      busyAppointments,
      startsAt,
      endsAt,
      busyUntil,
      timezone: "UTC",
      locale: "ro",
      excludeWorkerId: "mihai",
    });
    // Vlad's 10:30 booking is no_show (slot freed!), Ana is free, Elena does not start until 12:00.
    expect(free).toEqual([
      { id: "vlad", name: "Vlad", role: "barber", roleLabel: "Frizer" },
      { id: "ana", name: "Ana", role: "barber", roleLabel: "Frizer" },
    ]);
  });

  it("treats an unassigned active booking as blocking for all workers", () => {
    const unassigned: BusyAppointmentRow[] = [
      {
        id: "u1",
        clientName: "Shared",
        service: "",
        startsAt: new Date("2026-12-21T10:00:00.000Z"),
        endsAt: new Date("2026-12-21T10:30:00.000Z"),
        busyUntil: null,
        workerId: null,
        status: "booked",
      },
    ];
    const free = findAvailableWorkersForRange({
      workers,
      busyAppointments: unassigned,
      startsAt: new Date("2026-12-21T10:00:00.000Z"),
      endsAt: new Date("2026-12-21T10:30:00.000Z"),
      timezone: "UTC",
      locale: "en",
    });
    expect(free).toEqual([]);
  });

  it("keeps worker opening-hours checks aligned with endsAt even when buffer extends past closing", () => {
    const freeAtClosing = findAvailableWorkersForRange({
      workers: [workers[0]!],
      busyAppointments: [],
      startsAt: new Date("2026-12-21T16:30:00.000Z"),
      endsAt: new Date("2026-12-21T17:00:00.000Z"),
      busyUntil: new Date("2026-12-21T17:15:00.000Z"),
      timezone: "UTC",
      locale: "en",
    });
    expect(freeAtClosing.map((worker) => worker.id)).toEqual(["mihai"]);
  });
});

describe("listing buffers and DST wall times", () => {
  const services = [
    { name: "Tuns", bufferMin: null },
    { name: "Vopsit", bufferMin: 20 },
    { name: "Manichiură", bufferMin: 10 },
  ];

  it("uses the named service buffer, then the default, and the longest buffer when the service is unknown", () => {
    expect(
      resolveListingBufferMinutes({
        services,
        defaultBufferMinutes: 15,
        serviceName: "Vopsit",
      }),
    ).toBe(20);
    expect(
      resolveListingBufferMinutes({
        services,
        defaultBufferMinutes: 15,
        serviceName: "Tuns",
      }),
    ).toBe(15);
    expect(
      resolveListingBufferMinutes({
        services,
        defaultBufferMinutes: 15,
      }),
    ).toBe(20);
    expect(
      resolveListingBufferMinutes({
        services,
        defaultBufferMinutes: 15,
        explicitBufferMinutes: 5,
      }),
    ).toBe(5);
  });

  it("loads appointments through the listed slot length and buffer past the horizon", () => {
    const to = new Date("2026-12-21T18:00:00.000Z");
    expect(listingQueryEnd(to, 30, 10).toISOString()).toBe("2026-12-21T18:40:00.000Z");
    const lastStart = new Date("2026-12-21T17:45:00.000Z");
    const busyUntil = new Date(lastStart.getTime() + (30 + 10) * 60_000);
    expect(busyUntil.getTime()).toBeLessThanOrEqual(listingQueryEnd(to, 30, 10).getTime());
  });

  it("keeps an overnight visit on the next day and drops a buffer-only midnight overflow", () => {
    const day = new Date("2026-12-22T00:00:00.000Z");
    const dayEnd = new Date("2026-12-23T00:00:00.000Z");
    expect(
      visitCardBelongsOnDay(
        { startsAt: new Date("2026-12-21T22:00:00.000Z"), endsAt: new Date("2026-12-22T08:00:00.000Z") },
        day,
        dayEnd,
      ),
    ).toBe(true);
    expect(
      visitCardBelongsOnDay(
        { startsAt: new Date("2026-12-21T23:30:00.000Z"), endsAt: new Date("2026-12-21T23:50:00.000Z") },
        day,
        dayEnd,
      ),
    ).toBe(false);
    expect(
      visitCardBelongsOnDay(
        { startsAt: new Date("2026-12-22T10:00:00.000Z"), endsAt: new Date("2026-12-22T10:30:00.000Z") },
        day,
        dayEnd,
      ),
    ).toBe(true);
  });

  it("places an overnight continuation on the next day without yesterday's start", () => {
    const day = new Date("2026-12-22T00:00:00.000Z");
    const dayEnd = new Date("2026-12-23T00:00:00.000Z");
    const overnight = {
      startsAt: new Date("2026-12-21T22:00:00.000Z"),
      endsAt: new Date("2026-12-22T08:00:00.000Z"),
    };
    const morningSlots = [
      { startsAt: new Date("2026-12-22T09:00:00.000Z"), endsAt: new Date("2026-12-22T09:30:00.000Z") },
    ];
    expect(visitCardPlacementOnDay(overnight, day, dayEnd, morningSlots, new Set())).toEqual({
      startsAt: day,
      continues: true,
    });
    expect(
      visitCardPlacementOnDay(
        { startsAt: overnight.startsAt, endsAt: new Date("2026-12-22T10:00:00.000Z") },
        day,
        dayEnd,
        morningSlots,
        new Set(),
      ),
    ).toEqual({
      startsAt: new Date("2026-12-22T09:00:00.000Z"),
      continues: true,
    });
    expect(
      visitCardPlacementOnDay(
        { startsAt: new Date("2026-12-22T10:00:00.000Z"), endsAt: new Date("2026-12-22T10:30:00.000Z") },
        day,
        dayEnd,
        morningSlots,
        new Set(),
      ),
    ).toEqual({
      startsAt: new Date("2026-12-22T10:00:00.000Z"),
      continues: false,
    });
  });

  it("rejects a Europe/Bucharest clock time that does not exist on the spring-forward gap", () => {
    expect(zonedWallTimeIfValid(2026, 3, 29, 3, 30, "Europe/Bucharest")).toBeNull();
    const valid = zonedWallTimeIfValid(2026, 3, 29, 4, 30, "Europe/Bucharest");
    expect(valid).toBeInstanceOf(Date);
    expect(valid?.toISOString()).toBe("2026-03-29T01:30:00.000Z");
  });
});
