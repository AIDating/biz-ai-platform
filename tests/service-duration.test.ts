import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ro } from "@/i18n/ro";
import { parseDurationValue, parseServices, servicesFromLocaleForm, upsertServiceList } from "@/lib/services";
import {
  durationAfterServicePick,
  durationUnitLabel,
  minutesFieldFromParts,
  serviceDurationToMinutes,
  splitServiceDuration,
} from "@/lib/service-duration";
import { DAY_MINUTES, MAX_APPOINTMENT_MINUTES, formatDurationLabel } from "@/lib/stay";

const blankForm = {
  locale: "ro" as const,
  names: ["Tuns"],
  prices: ["100"],
  notes: [""],
  touched: ["1"],
  isNew: ["1"],
  sourcePrices: [""],
  sourceCurrencies: ["RON"],
};

describe("service duration units", () => {
  it("picks days, then hours, otherwise minutes when a service is loaded", () => {
    expect(splitServiceDuration(90)).toEqual({ amount: "90", unit: "minutes" });
    expect(splitServiceDuration(45)).toEqual({ amount: "45", unit: "minutes" });
    expect(splitServiceDuration(150)).toEqual({ amount: "150", unit: "minutes" });
    expect(splitServiceDuration(60)).toEqual({ amount: "1", unit: "hours" });
    expect(splitServiceDuration(120)).toEqual({ amount: "2", unit: "hours" });
    expect(splitServiceDuration(1440)).toEqual({ amount: "1", unit: "days" });
    expect(splitServiceDuration(2 * DAY_MINUTES)).toEqual({ amount: "2", unit: "days" });
    expect(splitServiceDuration(MAX_APPOINTMENT_MINUTES)).toEqual({ amount: "7", unit: "days" });
  });

  it("labels the unit in Romanian and English, singular and plural", () => {
    expect(durationUnitLabel("minutes", 1, "ro")).toBe("minut");
    expect(durationUnitLabel("minutes", 90, "ro")).toBe("minute");
    expect(durationUnitLabel("hours", 1, "ro")).toBe("oră");
    expect(durationUnitLabel("hours", 2, "ro")).toBe("ore");
    expect(durationUnitLabel("hours", 1.5, "ro")).toBe("ore");
    expect(durationUnitLabel("days", 1, "ro")).toBe("zi");
    expect(durationUnitLabel("days", 2, "ro")).toBe("zile");
    expect(durationUnitLabel("minutes", 1, "en")).toBe("minute");
    expect(durationUnitLabel("minutes", 90, "en")).toBe("minutes");
    expect(durationUnitLabel("hours", 1, "en")).toBe("hour");
    expect(durationUnitLabel("hours", 2, "en")).toBe("hours");
    expect(durationUnitLabel("days", 1, "en")).toBe("day");
    expect(durationUnitLabel("days", 2, "en")).toBe("days");
    expect(formatDurationLabel(90, "ro")).toBe("1 oră 30 min");
    expect(formatDurationLabel(1440, "ro")).toBe("24 ore (1 zi)");
    expect(formatDurationLabel(1440, "en")).toBe("24 hours (1 day)");
    expect(formatDurationLabel(90, "ro")).not.toMatch(/1440|90 min/);
    expect(ro.agent.durationRange).toContain("10 minute");
    expect(en.agent.durationRange).toContain("10 minutes");
    expect(ro.onboarding.errors.catalog_duration_range).toContain("7 zile");
    expect(en.onboarding.errors.catalog_duration_range).toContain("7 days");
  });

  it("converts hours and days to minutes and rejects anything outside 10 minutes to 7 days", () => {
    expect(serviceDurationToMinutes("", "minutes")).toBeNull();
    expect(serviceDurationToMinutes("10", "minutes")).toBe(10);
    expect(serviceDurationToMinutes("9", "minutes")).toBe("invalid");
    expect(serviceDurationToMinutes("1.5", "hours")).toBe(90);
    expect(serviceDurationToMinutes("1,5", "hours")).toBe(90);
    expect(serviceDurationToMinutes("2", "hours")).toBe(120);
    expect(serviceDurationToMinutes("24", "hours")).toBe(DAY_MINUTES);
    expect(serviceDurationToMinutes("0.1", "hours")).toBe("invalid");
    expect(serviceDurationToMinutes("1", "days")).toBe(DAY_MINUTES);
    expect(serviceDurationToMinutes("7", "days")).toBe(MAX_APPOINTMENT_MINUTES);
    expect(serviceDurationToMinutes("8", "days")).toBe("invalid");
    expect(serviceDurationToMinutes("1.5", "days")).toBe("invalid");
    expect(serviceDurationToMinutes("10081", "minutes")).toBe("invalid");
    expect(minutesFieldFromParts("1", "days")).toBe(String(DAY_MINUTES));
    expect(minutesFieldFromParts("90", "minutes")).toBe("90");
    expect(minutesFieldFromParts("9", "minutes")).toBe("invalid");
    expect(minutesFieldFromParts("", "hours")).toBe("");
    expect(minutesFieldFromParts("2", "weeks")).toBe("invalid");
    expect(parseDurationValue("1")).toBe(1);
    expect(parseDurationValue("9")).toBe(9);
    expect(parseDurationValue(5)).toBe(5);
    expect(parseDurationValue("0")).toBeNull();
    expect(parseDurationValue("0.4")).toBeNull();
    expect(parseDurationValue("10")).toBe(10);
    expect(parseDurationValue(String(MAX_APPOINTMENT_MINUTES))).toBe(MAX_APPOINTMENT_MINUTES);
    const stored = parseServices(
      JSON.stringify([{ name: "Scurt", durationMin: 5, price: 10, currency: "RON", note: "" }]),
    );
    expect(stored[0]?.durationMin).toBe(5);
    expect(parseServices(JSON.stringify([{ name: "Cinci", detail: "5 min · 10 lei" }]))[0]?.durationMin).toBe(5);
  });

  it("stores minutes from the form and copies a service length onto a new appointment", () => {
    const saved = servicesFromLocaleForm({ ...blankForm, durations: ["90"] });
    expect(saved.ok && saved.services[0]?.durationMin).toBe(90);
    const day = servicesFromLocaleForm({ ...blankForm, durations: [String(DAY_MINUTES)] });
    expect(day.ok && day.services[0]?.durationMin).toBe(DAY_MINUTES);
    const tooShort = servicesFromLocaleForm({ ...blankForm, durations: ["9"] });
    expect(tooShort).toEqual({ ok: false, error: "duration" });
    const tooLong = servicesFromLocaleForm({ ...blankForm, durations: ["invalid"] });
    expect(tooLong).toEqual({ ok: false, error: "duration" });
    expect(upsertServiceList([], { name: "Scurt", durationMin: 5 })).toEqual({ ok: false, error: "invalid" });
    expect(durationAfterServicePick("create", 30, 45)).toBe(45);
    expect(durationAfterServicePick("create", 30, 1440)).toBe(1440);
    expect(durationAfterServicePick("create", 30, null)).toBe(30);
    expect(durationAfterServicePick("create", 30, 9)).toBe(30);
    expect(durationAfterServicePick("edit", 60, 45)).toBe(60);
  });
});
