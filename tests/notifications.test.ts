import { describe, expect, it } from "vitest";
import {
  buildDedupeKey,
  parseNotificationSettings,
  DEFAULT_CHANNEL_ORDER,
} from "@/lib/notifications/config";
import {
  dispatchNotification,
  dispatchNotificationSafe,
  type DispatchAppointment,
  type DispatchDeps,
  type NotificationLogWrite,
} from "@/lib/notifications/dispatch";
import { matchNotificationKeyword } from "@/lib/notifications/opt-out";
import { isWithinQuietHours } from "@/lib/notifications/quiet-hours";
import { reminderEventForStart, reminderWindow } from "@/lib/notifications/reminders";
import { buildNotificationMessage } from "@/lib/notifications/templates";

const STARTS = new Date("2026-12-26T10:00:00.000Z");

function appointment(overrides: Partial<DispatchAppointment> = {}): DispatchAppointment {
  return {
    id: "apt_1",
    tenantId: "ten_1",
    visitorId: null,
    clientName: "Ioana Vasilescu",
    clientPhone: "0733123456",
    clientEmail: "",
    service: "Igienizare",
    startsAt: STARTS,
    status: "booked",
    workerId: null,
    ...overrides,
  };
}

function memoryDeps(overrides: Partial<DispatchDeps> = {}): { deps: DispatchDeps; logs: NotificationLogWrite[] } {
  const logs: NotificationLogWrite[] = [];
  const deps: DispatchDeps = {
    now: new Date("2026-12-25T10:00:00.000Z"),
    loadSettings: async () => parseNotificationSettings({ quietHours: { enabled: false } }),
    loadAppointment: async () => appointment(),
    loadContext: async () => ({
      businessName: "Clinica Dentară Exemplu",
      timeZone: "Europe/Bucharest",
      workerName: "Dr. Elena",
    }),
    isOptedOut: async () => false,
    isBlocked: async () => false,
    findExistingLogs: async (_tenantId, prefix) =>
      logs.filter((row) => row.dedupeKey.startsWith(prefix)).map((row) => ({ dedupeKey: row.dedupeKey, status: row.status })),
    writeLog: async (row) => {
      const index = logs.findIndex((item) => item.dedupeKey === row.dedupeKey);
      if (index >= 0) logs[index] = row;
      else logs.push(row);
      return index >= 0 ? "duplicate" : "created";
    },
    insideWhatsAppWindow: async () => true,
    sendWhatsApp: async () => ({ ok: false, skipped: true, providerMessageId: "", error: "whatsapp_not_configured" }),
    sendSms: async () => ({ ok: false, skipped: true, providerMessageId: "", error: "sms_not_configured" }),
    ...overrides,
  };
  return { deps, logs };
}

describe("notification templates", () => {
  it("builds Romanian and English copy with service, worker, and local time", () => {
    const ro = buildNotificationMessage({
      event: "created",
      language: "ro",
      businessName: "Clinica Dentară Exemplu",
      service: "Igienizare",
      workerName: "Dr. Elena",
      startsAt: STARTS,
      timeZone: "Europe/Bucharest",
    });
    const en = buildNotificationMessage({
      event: "reminder_2h",
      language: "en",
      businessName: "Demo Clinic",
      service: "Cleaning",
      workerName: "Dr. Elena",
      startsAt: STARTS,
      timeZone: "Europe/Bucharest",
    });
    expect(ro).toContain("Clinica Dentară Exemplu");
    expect(ro).toContain("Igienizare");
    expect(ro).toContain("Dr. Elena");
    expect(ro).toContain("STOP");
    expect(en).toContain("Demo Clinic");
    expect(en).toContain("Cleaning");
    expect(en).toContain("2 hours");
  });
});

describe("dedupe keys", () => {
  it("includes appointment, event, start ISO, and channel so a reschedule can send again", () => {
    const first = buildDedupeKey({
      appointmentId: "apt_1",
      event: "reminder_24h",
      startsAt: STARTS,
      channel: "whatsapp",
    });
    const moved = buildDedupeKey({
      appointmentId: "apt_1",
      event: "reminder_24h",
      startsAt: new Date("2026-12-27T10:00:00.000Z"),
      channel: "whatsapp",
    });
    expect(first).toBe(`apt_1:reminder_24h:${STARTS.toISOString()}:whatsapp`);
    expect(moved).not.toBe(first);
  });

  it("does not send created twice when a cancelled booking is reopened at the same start", async () => {
    const { deps, logs } = memoryDeps({
      sendWhatsApp: async () => ({ ok: true, skipped: false, providerMessageId: "wamid.1", error: "" }),
    });
    const first = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "created" }, deps);
    const second = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "created" }, deps);
    expect(first.status).toBe("sent");
    expect(second.status).toBe("skipped");
    expect(second.error).toBe("duplicate");
    expect(logs.filter((row) => row.status === "sent")).toHaveLength(1);
  });
});

describe("channel fallback", () => {
  it("falls back from WhatsApp to SMS, then skips when neither channel is configured", async () => {
    const sms = memoryDeps({
      sendWhatsApp: async () => ({ ok: false, skipped: true, providerMessageId: "", error: "whatsapp_not_configured" }),
      sendSms: async () => ({ ok: true, skipped: false, providerMessageId: "SM1", error: "" }),
    });
    const smsResult = await dispatchNotification(
      { tenantId: "ten_1", appointmentId: "apt_1", event: "confirmed" },
      sms.deps,
    );
    expect(smsResult).toMatchObject({ status: "sent", channel: "sms" });

    const none = memoryDeps();
    const skipped = await dispatchNotification(
      { tenantId: "ten_1", appointmentId: "apt_1", event: "cancelled" },
      none.deps,
    );
    expect(skipped.status).toBe("skipped");
    expect(none.logs.some((row) => row.status === "skipped" && row.channel === "none")).toBe(true);
  });

  it("tries SMS after a WhatsApp provider failure", async () => {
    const { deps, logs } = memoryDeps({
      sendWhatsApp: async () => ({ ok: false, skipped: false, providerMessageId: "", error: "http_500" }),
      sendSms: async () => ({ ok: true, skipped: false, providerMessageId: "SM2", error: "" }),
    });
    const result = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "created" }, deps);
    expect(result).toMatchObject({ status: "sent", channel: "sms" });
    expect(logs.some((row) => row.channel === "whatsapp" && row.status === "failed")).toBe(true);
  });
});

describe("opt-out keywords", () => {
  it("matches STOP / DEZABONARE / UNSUBSCRIBE and START / ABONARE exactly", () => {
    expect(matchNotificationKeyword(" stop ")).toBe("opt_out");
    expect(matchNotificationKeyword("DEZABONARE")).toBe("opt_out");
    expect(matchNotificationKeyword("Unsubscribe")).toBe("opt_out");
    expect(matchNotificationKeyword("START")).toBe("opt_in");
    expect(matchNotificationKeyword("abonare")).toBe("opt_in");
    expect(matchNotificationKeyword("please stop")).toBeNull();
    expect(matchNotificationKeyword("STOP ALL")).toBeNull();
  });

  it("records opted_out and does not send", async () => {
    const { deps, logs } = memoryDeps({
      isOptedOut: async () => true,
      sendWhatsApp: async () => ({ ok: true, skipped: false, providerMessageId: "wamid.x", error: "" }),
    });
    const result = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "created" }, deps);
    expect(result.status).toBe("opted_out");
    expect(logs[0]?.status).toBe("opted_out");
  });
});

describe("reminder windows and quiet hours", () => {
  it("selects 24h and 2h reminder events inside the cron slack window", () => {
    const settings = parseNotificationSettings({});
    const now = new Date("2026-12-25T10:00:00.000Z");
    expect(reminderEventForStart(new Date("2026-12-26T10:00:00.000Z"), now, settings)).toBe("reminder_24h");
    expect(reminderEventForStart(new Date("2026-12-25T12:00:00.000Z"), now, settings)).toBe("reminder_2h");
    expect(reminderEventForStart(new Date("2026-12-25T18:00:00.000Z"), now, settings)).toBeNull();
    const window = reminderWindow(now, 24 * 60);
    expect(window.from.toISOString()).toBe("2026-12-26T09:30:00.000Z");
    expect(window.to.toISOString()).toBe("2026-12-26T10:30:00.000Z");
  });

  it("defers non-urgent reminders during quiet hours and still sends cancellations", async () => {
    expect(
      isWithinQuietHours(new Date("2026-12-25T20:30:00.000Z"), "Europe/Bucharest", {
        enabled: true,
        start: "21:00",
        end: "08:00",
      }),
    ).toBe(true);
    expect(
      isWithinQuietHours(new Date("2026-12-25T10:00:00.000Z"), "Europe/Bucharest", {
        enabled: true,
        start: "21:00",
        end: "08:00",
      }),
    ).toBe(false);

    const quietNow = new Date("2026-12-25T20:30:00.000Z");
    const { deps } = memoryDeps({
      now: quietNow,
      loadSettings: async () => parseNotificationSettings({ quietHours: { enabled: true, start: "21:00", end: "08:00" } }),
      sendWhatsApp: async () => ({ ok: true, skipped: false, providerMessageId: "wamid.q", error: "" }),
    });
    const reminder = await dispatchNotification(
      { tenantId: "ten_1", appointmentId: "apt_1", event: "reminder_2h" },
      deps,
    );
    const cancelled = await dispatchNotification(
      { tenantId: "ten_1", appointmentId: "apt_1", event: "cancelled" },
      deps,
    );
    expect(reminder.status).toBe("deferred");
    expect(cancelled.status).toBe("sent");
  });
});

describe("never-throw guarantee", () => {
  it("returns failed instead of throwing when a dependency explodes", async () => {
    const result = await dispatchNotificationSafe(
      { tenantId: "ten_1", appointmentId: "apt_1", event: "created" },
      {
        loadSettings: async () => {
          throw new Error("db_down");
        },
      },
    );
    expect(result.status).toBe("failed");
    expect(DEFAULT_CHANNEL_ORDER).toEqual(["whatsapp", "sms"]);
  });
});
