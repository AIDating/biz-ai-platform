import { describe, expect, it } from "vitest";
import { parseDurationValue, BUSINESS_SLOT_PRESETS, isBusinessSlotPreset } from "@/lib/services";
import { generateSlots, rangesOverlap } from "@/lib/slots";
import {
  DAY_MINUTES,
  MAX_APPOINTMENT_MINUTES,
  appointmentDurationChoices,
  appointmentUpdateMinutes,
  bookingDurationChoices,
  endsAtFromMinutes,
  formatDurationChoice,
  formatDurationLabel,
  formatSlotPreset,
  formatStaySpan,
  halfHourDurations,
  isAllowedDuration,
  openingEndMin,
  readStayRequest,
  stayDayCount,
  stayWithinOpenings,
  type OpeningWindow,
} from "@/lib/stay";
import { closingTimeToMinutes, minutesToTimeInput, timeToMinutes, zonedParts, zonedWallTime } from "@/lib/time";

const week = (patch?: Partial<OpeningWindow> & { closed?: number[] }): OpeningWindow[] =>
  [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    dayOfWeek: day,
    enabled: !(patch?.closed ?? []).includes(day),
    startMin: patch?.startMin ?? 9 * 60,
    endMin: patch?.endMin ?? 17 * 60,
  }));

describe("stay durations", () => {
  it("accepts every 30-minute step through 24 hours, and stays of 2 to 7 days", () => {
    const steps = halfHourDurations();
    expect(steps).toHaveLength(48);
    expect(steps[0]).toBe(30);
    expect(steps[1]).toBe(60);
    expect(steps).toContain(90);
    expect(steps).toContain(150);
    expect(steps.at(-2)).toBe(1410);
    expect(steps.at(-1)).toBe(DAY_MINUTES);
    for (const minutes of steps) expect(isAllowedDuration(minutes)).toBe(true);
    for (let days = 2; days <= 7; days += 1) expect(isAllowedDuration(days * DAY_MINUTES)).toBe(true);
    expect(isAllowedDuration(45)).toBe(true);
    expect(MAX_APPOINTMENT_MINUTES).toBe(10_080);
    expect(isAllowedDuration(8 * DAY_MINUTES)).toBe(false);
    expect(isAllowedDuration(9)).toBe(false);
    expect(isAllowedDuration(10.5)).toBe(false);
  });

  it("reads stayDays and durationMinutes, and rejects an 8-day stay", () => {
    expect(readStayRequest({})).toEqual({ kind: "default" });
    expect(readStayRequest({ stayDays: 3 })).toEqual({ kind: "minutes", minutes: 3 * DAY_MINUTES });
    expect(readStayRequest({ stayDays: "7", durationMinutes: 30 })).toEqual({
      kind: "minutes",
      minutes: 7 * DAY_MINUTES,
    });
    expect(readStayRequest({ durationMinutes: 120 })).toEqual({ kind: "minutes", minutes: 120 });
    expect(readStayRequest({ stayDays: 8 })).toEqual({ kind: "invalid" });
    expect(readStayRequest({ durationMinutes: 10_081 })).toEqual({ kind: "invalid" });
  });

  it("offers every 30 minutes through 24 hours, then 2 to 7 days", () => {
    const expected = [
      ...halfHourDurations(),
      2 * DAY_MINUTES,
      3 * DAY_MINUTES,
      4 * DAY_MINUTES,
      5 * DAY_MINUTES,
      6 * DAY_MINUTES,
      7 * DAY_MINUTES,
    ];
    expect(appointmentDurationChoices()).toEqual(expected);
    expect(bookingDurationChoices(90)).toEqual(expected);
    expect(bookingDurationChoices(45)).toEqual([45, ...expected]);
    expect(bookingDurationChoices(5)).toEqual([5, ...expected]);
    expect(bookingDurationChoices(9)).toEqual([9, ...expected]);
    expect(bookingDurationChoices(1)).toEqual([1, ...expected]);
    expect(bookingDurationChoices(0)).toEqual(expected);
    expect(appointmentUpdateMinutes({ requested: { kind: "invalid" }, postedMinutes: 5, existingMinutes: 5 })).toEqual({
      ok: true,
      minutes: 5,
      keepLegacyDuration: true,
    });
    expect(appointmentUpdateMinutes({ requested: { kind: "invalid" }, postedMinutes: 7, existingMinutes: 5 })).toEqual({
      ok: false,
    });
    expect(appointmentUpdateMinutes({ requested: { kind: "minutes", minutes: 30 }, postedMinutes: 30, existingMinutes: 5 })).toEqual({
      ok: true,
      minutes: 30,
      keepLegacyDuration: false,
    });
    expect(appointmentUpdateMinutes({ requested: { kind: "default" }, postedMinutes: null, existingMinutes: 5 })).toEqual({
      ok: true,
      minutes: 5,
      keepLegacyDuration: true,
    });
    expect(BUSINESS_SLOT_PRESETS).toEqual(halfHourDurations());
    expect(isBusinessSlotPreset(90)).toBe(true);
    expect(isBusinessSlotPreset(1410)).toBe(true);
    expect(isBusinessSlotPreset(2 * DAY_MINUTES)).toBe(false);
    expect(bookingDurationChoices(30).filter((minutes) => minutes === DAY_MINUTES)).toHaveLength(1);
  });

  it("labels half hours, whole hours, and day counts in English and Romanian", () => {
    expect(formatDurationChoice(45, "en")).toBe("45 min");
    expect(formatDurationChoice(30, "en")).toBe("30 min");
    expect(formatDurationChoice(60, "en")).toBe("1 hour");
    expect(formatDurationChoice(90, "en")).toBe("1 hour 30 min");
    expect(formatDurationChoice(150, "en")).toBe("2 hours 30 min");
    expect(formatDurationChoice(180, "en")).toBe("3 hours");
    expect(formatDurationChoice(930, "en")).toBe("15 hours 30 min");
    expect(formatDurationChoice(1410, "en")).toBe("23 hours 30 min");
    expect(formatDurationChoice(DAY_MINUTES, "en")).toBe("24 hours (1 day)");
    expect(formatDurationChoice(3 * DAY_MINUTES, "en")).toBe("3 days");
    expect(formatDurationChoice(7 * DAY_MINUTES, "en")).toBe("7 days");
    expect(formatDurationChoice(60, "ro")).toBe("1 oră");
    expect(formatDurationChoice(90, "ro")).toBe("1 oră 30 min");
    expect(formatDurationChoice(120, "ro")).toBe("2 ore");
    expect(formatDurationChoice(150, "ro")).toBe("2 ore 30 min");
    expect(formatDurationChoice(1410, "ro")).toBe("23 ore 30 min");
    expect(formatDurationChoice(DAY_MINUTES, "ro")).toBe("24 ore (1 zi)");
    expect(formatDurationChoice(2 * DAY_MINUTES, "ro")).toBe("2 zile");
    expect(formatDurationChoice(7 * DAY_MINUTES, "ro")).toBe("7 zile");
    expect(formatSlotPreset(DAY_MINUTES, "en")).toBe("24 hours (1 day)");
    expect(formatSlotPreset(90, "en")).toBe("1 hour 30 min");
    expect(formatSlotPreset(150, "en")).toBe("2 hours 30 min");
    expect(formatSlotPreset(120, "en")).toBe("2 hours");
    expect(formatSlotPreset(30, "ro")).toBe("30 min");
    expect(formatSlotPreset(90, "ro")).toBe("1 oră 30 min");
    expect(formatSlotPreset(DAY_MINUTES, "ro")).toBe("24 ore (1 zi)");
  });

  it("reads 23h 30m, then 24h (1 day), then 2 to 7 days, with no raw minute counts", () => {
    const choices = bookingDurationChoices(30);
    const enTail = choices.slice(-8).map((minutes) => formatDurationLabel(minutes, "en"));
    const roTail = choices.slice(-8).map((minutes) => formatDurationLabel(minutes, "ro"));
    expect(enTail).toEqual([
      "23 hours 30 min",
      "24 hours (1 day)",
      "2 days",
      "3 days",
      "4 days",
      "5 days",
      "6 days",
      "7 days",
    ]);
    expect(roTail).toEqual([
      "23 ore 30 min",
      "24 ore (1 zi)",
      "2 zile",
      "3 zile",
      "4 zile",
      "5 zile",
      "6 zile",
      "7 zile",
    ]);
    for (const minutes of choices) {
      for (const locale of ["en", "ro"] as const) {
        const label = formatDurationLabel(minutes, locale);
        expect(label).not.toMatch(/\b(90|930|1410|1440|2880|10080)\s*min\b/);
        expect(label).not.toMatch(/\d{3,}/);
      }
    }
    const span = formatStaySpan(
      new Date("2026-12-21T10:00:00.000Z"),
      new Date("2026-12-22T10:00:00.000Z"),
      "UTC",
      "ro",
    );
    expect(span.startsWith("24 ore (1 zi)")).toBe(true);
  });

  it("keeps a short visit inside one opening window", () => {
    const openings = week();
    const start = new Date("2026-12-18T10:00:00.000Z");
    expect(
      stayWithinOpenings({
        startsAt: start,
        endsAt: new Date("2026-12-18T10:30:00.000Z"),
        timezone: "UTC",
        openings,
      }),
    ).toBe(true);
    expect(
      stayWithinOpenings({
        startsAt: new Date("2026-12-18T16:00:00.000Z"),
        endsAt: new Date("2026-12-18T18:00:00.000Z"),
        timezone: "UTC",
        openings,
      }),
    ).toBe(false);
    expect(
      stayWithinOpenings({
        startsAt: start,
        endsAt: new Date("2026-12-18T13:00:00.000Z"),
        timezone: "UTC",
        openings,
      }),
    ).toBe(true);
  });

  it("accepts a 12-hour or 20-hour overnight stay when check-in and check-out sit inside hours", () => {
    const allDay = week({ startMin: 0, endMin: DAY_MINUTES });
    const reception = week();
    const noon = new Date("2026-12-18T12:00:00.000Z");
    const evening = new Date("2026-12-18T20:00:00.000Z");
    const morning = new Date("2026-12-18T10:00:00.000Z");

    expect(
      stayWithinOpenings({
        startsAt: noon,
        endsAt: new Date(noon.getTime() + 12 * 60 * 60_000),
        timezone: "UTC",
        openings: allDay,
      }),
    ).toBe(true);
    expect(
      stayWithinOpenings({
        startsAt: morning,
        endsAt: new Date(morning.getTime() + 20 * 60 * 60_000),
        timezone: "UTC",
        openings: allDay,
      }),
    ).toBe(true);
    expect(
      stayWithinOpenings({
        startsAt: evening,
        endsAt: new Date(evening.getTime() + 12 * 60 * 60_000),
        timezone: "UTC",
        openings: allDay,
      }),
    ).toBe(true);

    expect(
      stayWithinOpenings({
        startsAt: morning,
        endsAt: new Date(morning.getTime() + 12 * 60 * 60_000),
        timezone: "UTC",
        openings: reception,
      }),
    ).toBe(false);
    expect(
      stayWithinOpenings({
        startsAt: morning,
        endsAt: new Date(morning.getTime() + 20 * 60 * 60_000),
        timezone: "UTC",
        openings: reception,
      }),
    ).toBe(false);
    expect(
      stayWithinOpenings({
        startsAt: morning,
        endsAt: new Date(morning.getTime() + 90 * 60_000),
        timezone: "UTC",
        openings: reception,
      }),
    ).toBe(true);
  });

  it("allows a 24-hour stay and 2 to 7 days when each night is an open weekday", () => {
    const openings = week({ closed: [0] });
    const friday = new Date("2026-12-18T10:00:00.000Z");
    expect(
      stayWithinOpenings({
        startsAt: friday,
        endsAt: new Date("2026-12-19T10:00:00.000Z"),
        timezone: "UTC",
        openings,
      }),
    ).toBe(true);
    expect(stayDayCount(friday, new Date("2026-12-21T10:00:00.000Z"))).toBe(3);
    expect(
      stayWithinOpenings({
        startsAt: friday,
        endsAt: new Date("2026-12-21T10:00:00.000Z"),
        timezone: "UTC",
        openings,
      }),
    ).toBe(false);
    const monday = new Date("2026-12-14T10:00:00.000Z");
    const weekLater = new Date(monday.getTime() + 7 * DAY_MINUTES * 60_000);
    expect(
      stayWithinOpenings({ startsAt: monday, endsAt: weekLater, timezone: "UTC", openings: week() }),
    ).toBe(true);
    expect(
      stayWithinOpenings({
        startsAt: new Date("2026-12-18T18:00:00.000Z"),
        endsAt: new Date("2026-12-19T18:00:00.000Z"),
        timezone: "UTC",
        openings,
      }),
    ).toBe(false);
  });

  it("parses a service duration of 7 days and still rejects longer text", () => {
    expect(parseDurationValue(String(MAX_APPOINTMENT_MINUTES))).toBe(MAX_APPOINTMENT_MINUTES);
    expect(parseDurationValue(String(MAX_APPOINTMENT_MINUTES + 1))).toBeNull();
  });

  it("builds a 24-hour grid slot and blocks every short slot a multi-day stay covers", () => {
    const openAllDay = week({ startMin: 0, endMin: DAY_MINUTES });
    const from = new Date("2026-12-21T00:00:00.000Z");
    const to = new Date("2026-12-23T00:00:00.000Z");
    const fullDays = generateSlots({
      from,
      to,
      timezone: "UTC",
      slotMinutes: DAY_MINUTES,
      openings: openAllDay,
      busy: [],
      now: new Date("2026-01-01T00:00:00.000Z"),
    });
    expect(fullDays).toHaveLength(2);
    expect(fullDays[0]?.endsAt.getTime() - fullDays[0]!.startsAt.getTime()).toBe(DAY_MINUTES * 60_000);

    expect(
      generateSlots({
        from,
        to,
        timezone: "UTC",
        slotMinutes: DAY_MINUTES + 1,
        openings: openAllDay,
        busy: [],
        now: new Date("2026-01-01T00:00:00.000Z"),
      }),
    ).toEqual([]);

    const stayStart = new Date("2026-12-21T10:00:00.000Z");
    const stayEnd = new Date("2026-12-24T10:00:00.000Z");
    const slots = generateSlots({
      from: new Date("2026-12-21T00:00:00.000Z"),
      to: new Date("2026-12-25T00:00:00.000Z"),
      timezone: "UTC",
      slotMinutes: 30,
      openings: openAllDay,
      busy: [{ startsAt: stayStart, endsAt: stayEnd }],
      now: new Date("2026-01-01T00:00:00.000Z"),
    });
    expect(slots.some((slot) => slot.startsAt.getTime() === stayStart.getTime())).toBe(false);
    expect(slots.some((slot) => slot.startsAt.getTime() === new Date("2026-12-22T15:00:00.000Z").getTime())).toBe(
      false,
    );
    expect(slots.some((slot) => slot.startsAt.getTime() === stayEnd.getTime())).toBe(true);
    expect(rangesOverlap(stayStart, stayEnd, new Date("2026-12-22T10:00:00.000Z"), new Date("2026-12-23T10:00:00.000Z"))).toBe(
      true,
    );
  });

  it("treats 23:59 and 24:00 as the end of the day so a 24-hour slot fits", () => {
    expect(timeToMinutes("24:00")).toBe(DAY_MINUTES);
    expect(timeToMinutes("24:01")).toBeNull();
    expect(timeToMinutes("23:59")).toBe(23 * 60 + 59);
    expect(closingTimeToMinutes("23:59")).toBe(DAY_MINUTES);
    expect(closingTimeToMinutes("24:00")).toBe(DAY_MINUTES);
    expect(closingTimeToMinutes("17:00")).toBe(17 * 60);
    expect(minutesToTimeInput(DAY_MINUTES)).toBe("23:59");
    expect(openingEndMin(23 * 60 + 59)).toBe(DAY_MINUTES);

    const from = new Date("2026-12-21T00:00:00.000Z");
    const savedAs2359 = week({ startMin: 0, endMin: 23 * 60 + 59 });
    const slots = generateSlots({
      from,
      to: new Date("2026-12-22T00:00:00.000Z"),
      timezone: "UTC",
      slotMinutes: DAY_MINUTES,
      openings: savedAs2359,
      busy: [],
      now: new Date("2026-01-01T00:00:00.000Z"),
    });
    expect(slots).toHaveLength(1);
    expect(slots[0]?.startsAt.toISOString()).toBe(from.toISOString());
    expect(slots[0]?.endsAt.toISOString()).toBe("2026-12-22T00:00:00.000Z");
    expect(
      stayWithinOpenings({
        startsAt: from,
        endsAt: new Date("2026-12-22T00:00:00.000Z"),
        timezone: "UTC",
        openings: savedAs2359,
      }),
    ).toBe(true);
  });

  it("keeps the local clock across a daylight-saving change", () => {
    const london = "Europe/London";
    const springIn = zonedWallTime(2026, 3, 28, 16, 30, london);
    const springOut = endsAtFromMinutes(springIn, DAY_MINUTES, london);
    expect(zonedParts(springOut, london)).toMatchObject({ month: 3, day: 29, hour: 16, minute: 30 });
    expect(springOut.getTime() - springIn.getTime()).toBe(23 * 60 * 60_000);
    expect(stayDayCount(springIn, springOut, london)).toBe(1);
    expect(formatStaySpan(springIn, springOut, london, "en").startsWith("24 hours (1 day)")).toBe(true);
    expect(formatStaySpan(springIn, springOut, london, "ro").startsWith("24 ore (1 zi)")).toBe(true);

    const reception = week();
    expect(
      stayWithinOpenings({ startsAt: springIn, endsAt: springOut, timezone: london, openings: reception }),
    ).toBe(true);
    const drifted = new Date(springIn.getTime() + DAY_MINUTES * 60_000);
    expect(zonedParts(drifted, london).hour).toBe(17);
    expect(
      stayWithinOpenings({ startsAt: springIn, endsAt: drifted, timezone: london, openings: reception }),
    ).toBe(false);

    const autumnIn = zonedWallTime(2026, 10, 24, 10, 0, london);
    const autumnOut = endsAtFromMinutes(autumnIn, 7 * DAY_MINUTES, london);
    expect(zonedParts(autumnOut, london)).toMatchObject({ month: 10, day: 31, hour: 10, minute: 0 });
    expect(autumnOut.getTime() - autumnIn.getTime()).toBe((7 * DAY_MINUTES + 60) * 60_000);
    expect(stayDayCount(autumnIn, autumnOut, london)).toBe(7);
    expect(
      stayWithinOpenings({ startsAt: autumnIn, endsAt: autumnOut, timezone: london, openings: week() }),
    ).toBe(true);

    const from = zonedWallTime(2026, 3, 29, 0, 0, london);
    const daySlots = generateSlots({
      from,
      to: zonedWallTime(2026, 3, 30, 0, 0, london),
      timezone: london,
      slotMinutes: DAY_MINUTES,
      openings: week({ startMin: 0, endMin: DAY_MINUTES }),
      busy: [],
      now: new Date("2026-01-01T00:00:00.000Z"),
    });
    expect(daySlots).toHaveLength(1);
    expect(zonedParts(daySlots[0]!.endsAt, london)).toMatchObject({ month: 3, day: 30, hour: 0, minute: 0 });
    expect(daySlots[0]!.endsAt.getTime() - daySlots[0]!.startsAt.getTime()).toBe(23 * 60 * 60_000);
  });
});
