import { describe, expect, it } from "vitest";
import {
  buildDedupeKey,
  parseNotificationSettings,
  DEFAULT_CHANNEL_ORDER,
} from "@/lib/notifications/config";
import {
  claimRetryOwnsPending,
  dispatchNotification,
  dispatchNotificationSafe,
  notificationWorkerName,
  type DispatchAppointment,
  type DispatchDeps,
  type NotificationLogWrite,
} from "@/lib/notifications/dispatch";
import { onAppointmentCreated } from "@/lib/notifications/hooks";
import {
  anyOverlayOptedOut,
  expandIdentityTokens,
  matchNotificationKeyword,
  overlayMatchesNotificationIdentity,
} from "@/lib/notifications/opt-out";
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
      if (index >= 0) {
        if (logs[index]?.status === "sent" || logs[index]?.status === "opted_out") return "duplicate";
        logs[index] = row;
        return "duplicate";
      }
      logs.push(row);
      return "created";
    },
    claimLog: async (row) => {
      const index = logs.findIndex((item) => item.dedupeKey === row.dedupeKey);
      if (index < 0) {
        logs.push({ ...row, status: "pending" });
        return "claimed";
      }
      const existing = logs[index];
      if (existing?.status === "sent" || existing?.status === "opted_out" || existing?.status === "pending") {
        return "duplicate";
      }
      logs[index] = { ...row, status: "pending" };
      return "claimed";
    },
    insideWhatsAppWindow: async () => true,
    sendWhatsApp: async () => ({ ok: false, skipped: true, providerMessageId: "", error: "whatsapp_not_configured" }),
    sendSms: async () => ({ ok: false, skipped: true, providerMessageId: "", error: "sms_not_configured" }),
    sendEmail: async () => ({ ok: false, skipped: true, providerMessageId: "", error: "email_not_configured" }),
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
    expect(logs.filter((row) => row.status === "sent" && row.channel !== "claim")).toHaveLength(1);
  });

  it("sends confirmed again after a cancellation at the same start time", async () => {
    const { deps, logs } = memoryDeps({
      sendWhatsApp: async () => ({ ok: true, skipped: false, providerMessageId: "wamid.c", error: "" }),
    });
    const first = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "confirmed" }, deps);
    const cancelled = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "cancelled" }, deps);
    const second = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "confirmed" }, deps);
    expect(first.status).toBe("sent");
    expect(cancelled.status).toBe("sent");
    expect(second.status).toBe("sent");
    expect(logs.filter((row) => row.event === "confirmed" && row.status === "sent" && row.channel !== "claim")).toHaveLength(2);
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

  it("catches up a 2h reminder after quiet hours instead of dropping it", () => {
    const settings = parseNotificationSettings({});
    const afterQuietHours = new Date("2026-12-25T06:00:00.000Z");
    expect(reminderEventForStart(new Date("2026-12-25T07:00:00.000Z"), afterQuietHours, settings)).toBe("reminder_2h");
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

describe("dispatch guards", () => {
  it("skips a reminder when the reloaded appointment is cancelled or moved", async () => {
    const cancelled = memoryDeps({
      loadAppointment: async () => appointment({ status: "cancelled", startsAt: new Date("2026-12-25T12:00:00.000Z") }),
      sendWhatsApp: async () => ({ ok: true, skipped: false, providerMessageId: "wamid.r", error: "" }),
    });
    const cancelledResult = await dispatchNotification(
      { tenantId: "ten_1", appointmentId: "apt_1", event: "reminder_2h" },
      cancelled.deps,
    );
    expect(cancelledResult).toMatchObject({ status: "skipped", error: "appointment_inactive" });

    const moved = memoryDeps({
      loadAppointment: async () => appointment({ startsAt: new Date("2026-12-27T10:00:00.000Z") }),
      sendWhatsApp: async () => ({ ok: true, skipped: false, providerMessageId: "wamid.r", error: "" }),
    });
    const movedResult = await dispatchNotification(
      { tenantId: "ten_1", appointmentId: "apt_1", event: "reminder_2h" },
      moved.deps,
    );
    expect(movedResult).toMatchObject({ status: "skipped", error: "outside_reminder_window" });
  });

  it("claims the send so overlapping dispatches deliver once", async () => {
    let sends = 0;
    const { deps } = memoryDeps({
      sendWhatsApp: async () => {
        sends += 1;
        await new Promise((resolve) => setTimeout(resolve, 25));
        return { ok: true, skipped: false, providerMessageId: "wamid.once", error: "" };
      },
    });
    const [first, second] = await Promise.all([
      dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "created" }, deps),
      dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "created" }, deps),
    ]);
    expect(sends).toBe(1);
    expect([first.status, second.status].sort()).toEqual(["sent", "skipped"]);
  });

  it("stamps claim time from the wall clock instead of a frozen scan time", async () => {
    let claimAt = 0;
    const frozen = new Date("2020-01-01T00:00:00.000Z");
    const { deps } = memoryDeps({
      now: frozen,
      claimLog: async (_row, now) => {
        claimAt = now.getTime();
        return "claimed";
      },
      sendWhatsApp: async () => ({ ok: true, skipped: false, providerMessageId: "wamid.clock", error: "" }),
    });
    await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "created" }, deps);
    expect(claimAt).toBeGreaterThan(frozen.getTime());
  });

  it("treats a retried claim as owned when the pending row has the same token", () => {
    expect(claimRetryOwnsPending({ status: "pending", providerMessageId: "claim-1" }, "claim-1")).toBe(true);
    expect(claimRetryOwnsPending({ status: "pending", providerMessageId: "claim-2" }, "claim-1")).toBe(false);
    expect(claimRetryOwnsPending({ status: "sent", providerMessageId: "claim-1" }, "claim-1")).toBe(false);
  });

  it("sends after a claim write commits and then throws on the first attempt", async () => {
    let pendingToken = "";
    let attempts = 0;
    const { deps } = memoryDeps({
      claimLog: async (_row, _now, claimToken) => {
        attempts += 1;
        if (attempts === 1) {
          pendingToken = claimToken;
          throw new Error("timeout_after_commit");
        }
        return claimRetryOwnsPending({ status: "pending", providerMessageId: pendingToken }, claimToken)
          ? "claimed"
          : "duplicate";
      },
      sendWhatsApp: async () => ({ ok: true, skipped: false, providerMessageId: "wamid.retry", error: "" }),
    });
    const result = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "created" }, deps);
    expect(attempts).toBe(2);
    expect(result).toMatchObject({ status: "sent", channel: "whatsapp" });
  });

  it("returns failed instead of duplicate when the claim write keeps failing", async () => {
    const { deps } = memoryDeps({
      claimLog: async () => {
        throw new Error("db_down");
      },
      sendWhatsApp: async () => ({ ok: true, skipped: false, providerMessageId: "wamid.claim", error: "" }),
    });
    const result = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "created" }, deps);
    expect(result).toMatchObject({ status: "failed", error: "claim_failed" });
  });

  it("does not downgrade a sent log when a later write fails", async () => {
    const { deps, logs } = memoryDeps({
      sendWhatsApp: async () => ({ ok: true, skipped: false, providerMessageId: "wamid.keep", error: "" }),
    });
    await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "created" }, deps);
    const sent = logs.find((row) => row.channel === "whatsapp" && row.status === "sent");
    expect(sent).toBeTruthy();
    await deps.writeLog?.({
      ...sent!,
      status: "failed",
      error: "late_failure",
    });
    expect(logs.find((row) => row.dedupeKey === sent?.dedupeKey)?.status).toBe("sent");
  });

  it("uses the English default worker label when the tenant language is English", () => {
    expect(notificationWorkerName({ customName: "", position: 2 }, "en")).toBe("Worker 2");
    expect(notificationWorkerName({ customName: "", position: 2 }, "ro")).toBe("Lucrător 2");
  });
});

describe("alias opt-out", () => {
  it("treats an email or visitor overlay as opted out after the client later has a phone", () => {
    const identity = { phone: "0733123456", email: "ioana@example.com", visitorId: "vis_1", clientKey: "p:40733123456" };
    expect(
      anyOverlayOptedOut(
        [{ clientKey: "e:ioana@example.com", phone: "", email: "ioana@example.com", preferencesJson: "{\"notificationsOptOut\":true}" }],
        identity,
      ),
    ).toBe(true);
    expect(
      anyOverlayOptedOut(
        [{ clientKey: "v:vis_1", phone: "", email: "", preferencesJson: "{\"notificationsOptOut\":true}" }],
        identity,
      ),
    ).toBe(true);
    expect(
      anyOverlayOptedOut(
        [{ clientKey: "e:other@example.com", phone: "", email: "other@example.com", preferencesJson: "{\"notificationsOptOut\":true}" }],
        identity,
      ),
    ).toBe(false);
  });

  it("matches every visitor alias when opting a grouped client back in", () => {
    const identity = {
      phone: "0733123456",
      email: "ioana@example.com",
      clientKey: "p:40733123456",
      visitorIds: ["vis_1", "vis_2"],
      aliasKeys: ["p:40733123456", "e:ioana@example.com", "v:vis_1", "v:vis_2"],
    };
    expect(
      overlayMatchesNotificationIdentity(
        { clientKey: "v:vis_2", phone: "", email: "", preferencesJson: "{\"notificationsOptOut\":true}" },
        identity,
      ),
    ).toBe(true);
    expect(
      overlayMatchesNotificationIdentity(
        { clientKey: "e:ioana@example.com", phone: "", email: "ioana@example.com", preferencesJson: "{\"notificationsOptOut\":true}" },
        identity,
      ),
    ).toBe(true);
  });

  it("expands visitor aliases from identity records without regrouping the full directory", () => {
    const expanded = expandIdentityTokens(
      ["p:40733123456"],
      [
        ["p:40733123456", "v:vis_1"],
        ["v:vis_1", "e:ioana@example.com"],
        ["e:ioana@example.com", "v:vis_2"],
        ["p:40700000000"],
      ],
    );
    expect(expanded).toEqual(expect.arrayContaining(["p:40733123456", "v:vis_1", "e:ioana@example.com", "v:vis_2"]));
    expect(expanded).not.toContain("p:40700000000");
  });

  it("picks up a newly linked visitor alias from a fresh identity snapshot", () => {
    const stale = expandIdentityTokens(["p:40733123456"], [["p:40733123456"]]);
    expect(stale).not.toContain("v:vis_new");
    const fresh = expandIdentityTokens(
      ["p:40733123456"],
      [
        ["p:40733123456"],
        ["p:40733123456", "v:vis_new"],
      ],
    );
    expect(fresh).toContain("v:vis_new");
    expect(
      anyOverlayOptedOut(
        [{ clientKey: "v:vis_new", phone: "", email: "", preferencesJson: "{\"notificationsOptOut\":true}" }],
        { phone: "0733123456", aliasKeys: fresh, visitorIds: ["vis_new"] },
      ),
    ).toBe(true);
  });
});

describe("booking hooks", () => {
  it("does not throw when scheduling a notification outside a Next request", () => {
    expect(() =>
      onAppointmentCreated("ten_1", { id: "apt_1", status: "booked", startsAt: STARTS }),
    ).not.toThrow();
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
