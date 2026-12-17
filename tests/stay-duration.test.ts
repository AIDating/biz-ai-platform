import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import { parseDurationValue } from "@/lib/services";
import { generateSlots, rangesOverlap } from "@/lib/slots";
import {
  DAY_MINUTES,
  MAX_APPOINTMENT_MINUTES,
  STANDARD_APPOINTMENT_MINUTES,
  bookingDurationChoices,
  formatDurationChoice,
  formatSlotPreset,
  isAllowedDuration,
  readStayRequest,
  stayDayCount,
  stayWithinOpenings,
  type OpeningWindow,
} from "@/lib/stay";

const week = (patch?: Partial<OpeningWindow> & { closed?: number[] }): OpeningWindow[] =>
  [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    dayOfWeek: day,
    enabled: !(patch?.closed ?? []).includes(day),
    startMin: patch?.startMin ?? 9 * 60,
    endMin: patch?.endMin ?? 17 * 60,
  }));

function choiceLabels(dict: typeof en) {
  return {
    minutes: dict.appointments.durationMinutes,
    hour: dict.appointments.durationHour,
    hours: dict.appointments.durationHours,
    day: dict.appointments.duration24h,
    days: dict.appointments.durationDays,
  };
}

function presetLabels(dict: typeof en) {
  return {
    minutes: dict.agent.minutes,
    hour: dict.agent.slotHour,
    hours: dict.agent.slotHours,
    day: dict.agent.slotDay,
  };
}

describe("stay durations", () => {
  it("accepts 30, 60, 120 and 180 minutes, 24 hours, and 1 to 7 days", () => {
    for (const minutes of STANDARD_APPOINTMENT_MINUTES) expect(isAllowedDuration(minutes)).toBe(true);
    expect(isAllowedDuration(DAY_MINUTES)).toBe(true);
    expect(isAllowedDuration(7 * DAY_MINUTES)).toBe(true);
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

  it("offers the current slot, standard visits, 24 hours, and each stay length once", () => {
    expect(bookingDurationChoices(45)).toEqual([
      45,
      30,
      60,
      120,
      180,
      DAY_MINUTES,
      2 * DAY_MINUTES,
      3 * DAY_MINUTES,
      4 * DAY_MINUTES,
      5 * DAY_MINUTES,
      6 * DAY_MINUTES,
      7 * DAY_MINUTES,
    ]);
    expect(bookingDurationChoices(30)[0]).toBe(30);
    expect(bookingDurationChoices(30).filter((minutes) => minutes === 30)).toHaveLength(1);
  });

  it("labels durations in English and Romanian", () => {
    const enLabels = choiceLabels(en);
    const roLabels = choiceLabels(ro);
    expect(formatDurationChoice(45, enLabels)).toBe("45 min");
    expect(formatDurationChoice(60, enLabels)).toBe("1 hour");
    expect(formatDurationChoice(180, enLabels)).toBe("3 hours");
    expect(formatDurationChoice(DAY_MINUTES, enLabels)).toBe("24 hours (1 day)");
    expect(formatDurationChoice(3 * DAY_MINUTES, enLabels)).toBe("3 days");
    expect(formatDurationChoice(7 * DAY_MINUTES, enLabels)).toBe("7 days");
    expect(formatDurationChoice(60, roLabels)).toBe("1 oră");
    expect(formatDurationChoice(120, roLabels)).toBe("2 ore");
    expect(formatDurationChoice(DAY_MINUTES, roLabels)).toBe("24 de ore (1 zi)");
    expect(formatDurationChoice(7 * DAY_MINUTES, roLabels)).toBe("7 zile");
    expect(formatSlotPreset(DAY_MINUTES, presetLabels(en))).toBe("24 hours (1 day)");
    expect(formatSlotPreset(120, presetLabels(en))).toBe("2 hours");
    expect(formatSlotPreset(30, presetLabels(ro))).toBe("30 minute");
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
});
