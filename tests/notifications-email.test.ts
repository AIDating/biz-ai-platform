import { afterEach, describe, expect, it } from "vitest";
import { parseNotificationSettings } from "@/lib/notifications/config";
import {
  dispatchNotification,
  type DispatchAppointment,
  type DispatchDeps,
  type NotificationLogWrite,
} from "@/lib/notifications/dispatch";
import { buildAppointmentEmail, buildTrialEmail, escapeHtml } from "@/lib/notifications/email-templates";
import {
  emailNotificationsConfigured,
  loadEmailEnvConfig,
  sendEmailNotification,
  setEmailProvider,
} from "@/lib/notifications/providers/email";
import { trialEmailEventForTenant, trialEndsAt } from "@/lib/notifications/trial";
import { scanAndDispatchTrialEmails } from "@/lib/notifications/trial-emails";

const STARTS = new Date("2026-12-26T10:00:00.000Z");
const CREATED = new Date("2026-12-20T10:00:00.000Z");

function appointment(overrides: Partial<DispatchAppointment> = {}): DispatchAppointment {
  return {
    id: "apt_1",
    tenantId: "ten_1",
    visitorId: null,
    clientName: "Ioana Vasilescu",
    clientPhone: "0733123456",
    clientEmail: "ioana@example.com",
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
    sendEmail: async () => ({ ok: true, skipped: false, providerMessageId: "email_1", error: "" }),
    ...overrides,
  };
  return { deps, logs };
}

const ORIGINAL_ENV = {
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  EMAIL_FROM: process.env.EMAIL_FROM,
};

afterEach(() => {
  if (ORIGINAL_ENV.RESEND_API_KEY === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = ORIGINAL_ENV.RESEND_API_KEY;
  if (ORIGINAL_ENV.EMAIL_FROM === undefined) delete process.env.EMAIL_FROM;
  else process.env.EMAIL_FROM = ORIGINAL_ENV.EMAIL_FROM;
  setEmailProvider(null);
});

describe("appointment email templates", () => {
  it("renders Romanian and English confirmation, reminder, and cancellation copy", () => {
    const ro = buildAppointmentEmail({
      event: "created",
      language: "ro",
      businessName: "Clinica Dentară Exemplu",
      service: "Igienizare",
      workerName: "Dr. Elena",
      startsAt: STARTS,
      timeZone: "Europe/Bucharest",
      clientName: "Ioana Vasilescu",
    });
    const en = buildAppointmentEmail({
      event: "reminder_2h",
      language: "en",
      businessName: "Demo Clinic",
      service: "Cleaning",
      workerName: "Dr. Elena",
      startsAt: STARTS,
      timeZone: "Europe/Bucharest",
      clientName: "Ioana",
    });
    const cancelled = buildAppointmentEmail({
      event: "cancelled",
      language: "en",
      businessName: "Demo Clinic",
      service: "Cleaning",
      startsAt: STARTS,
      timeZone: "Europe/Bucharest",
    });
    expect(ro.subject).toContain("Clinica Dentară Exemplu");
    expect(ro.html).toContain("Programarea dumneavoastră a fost salvată");
    expect(ro.html).toContain("Igienizare");
    expect(ro.text).toContain("Ioana Vasilescu");
    expect(en.subject).toContain("Demo Clinic");
    expect(en.html).toContain("2 hours");
    expect(cancelled.html).toContain("cancelled");
  });

  it("escapes business names in HTML", () => {
    expect(escapeHtml(`Clinic <script>alert("x")</script>`)).toBe(
      "Clinic &lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
    const rendered = buildAppointmentEmail({
      event: "confirmed",
      language: "en",
      businessName: `Clinic <b>X</b>`,
      service: "Cleaning",
      startsAt: STARTS,
      timeZone: "Europe/Bucharest",
    });
    expect(rendered.html).toContain("Clinic &lt;b&gt;X&lt;/b&gt;");
    expect(rendered.html).not.toContain("<b>X</b>");
  });
});

describe("trial email templates", () => {
  it("points owners to billing in Romanian and English", () => {
    const ending = buildTrialEmail({
      kind: "trial_ending",
      language: "ro",
      businessName: "Clinica Dentară Exemplu",
      billingUrl: "https://example.test/dashboard/billing",
      trialEndsAt: trialEndsAt(CREATED),
      timeZone: "Europe/Bucharest",
    });
    const ended = buildTrialEmail({
      kind: "trial_ended",
      language: "en",
      businessName: "Demo Clinic",
      billingUrl: "https://example.test/dashboard/billing",
      trialEndsAt: trialEndsAt(CREATED),
      timeZone: "Europe/Bucharest",
    });
    expect(ending.html).toContain("https://example.test/dashboard/billing");
    expect(ending.html).toContain("2 zile");
    expect(ended.subject).toContain("trial has ended");
    expect(ended.text).toContain("/dashboard/billing");
  });
});

describe("env-gated email skip", () => {
  it("treats email as not configured when the API key or from-address is missing", async () => {
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
    expect(emailNotificationsConfigured()).toBe(false);
    expect(loadEmailEnvConfig().ready).toBe(false);

    process.env.RESEND_API_KEY = "re_test_key";
    expect(emailNotificationsConfigured()).toBe(false);

    const skipped = await sendEmailNotification({
      to: "ioana@example.com",
      subject: "Test",
      html: "<p>Test</p>",
      text: "Test",
    });
    expect(skipped).toMatchObject({ ok: false, skipped: true, error: "email_not_configured" });
  });

  it("logs a skipped appointment email instead of faking a send when env is missing", async () => {
    const { deps, logs } = memoryDeps({
      sendEmail: async () => ({ ok: false, skipped: true, providerMessageId: "", error: "email_not_configured" }),
    });
    const result = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "created" }, deps);
    expect(result.status).toBe("skipped");
    expect(logs.some((row) => row.channel === "email" && row.status === "skipped" && row.error === "email_not_configured")).toBe(
      true,
    );
    expect(logs.some((row) => row.channel === "email" && row.status === "sent")).toBe(false);
  });
});

describe("appointment email dispatch and dedup", () => {
  it("sends confirmation email even when WhatsApp and SMS are not configured", async () => {
    const { deps, logs } = memoryDeps();
    const result = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "created" }, deps);
    expect(result).toMatchObject({ status: "sent", channel: "email" });
    expect(logs.some((row) => row.channel === "email" && row.status === "sent" && row.recipient === "ioana@example.com")).toBe(
      true,
    );
  });

  it("sends email to a client who has no phone number", async () => {
    const { deps, logs } = memoryDeps({
      loadAppointment: async () => appointment({ clientPhone: "" }),
    });
    const result = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "confirmed" }, deps);
    expect(result).toMatchObject({ status: "sent", channel: "email" });
    expect(logs.filter((row) => row.channel === "email" && row.status === "sent")).toHaveLength(1);
  });

  it("does not send the same appointment email twice", async () => {
    const { deps, logs } = memoryDeps();
    const first = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "reminder_24h" }, deps);
    const second = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "reminder_24h" }, deps);
    expect(first.status).toBe("sent");
    expect(second.status).toBe("skipped");
    expect(logs.filter((row) => row.channel === "email" && row.status === "sent")).toHaveLength(1);
  });

  it("still sends email after WhatsApp already delivered the same event", async () => {
    const { deps, logs } = memoryDeps({
      sendWhatsApp: async () => ({ ok: true, skipped: false, providerMessageId: "wamid.1", error: "" }),
    });
    const first = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "cancelled" }, deps);
    expect(first.status).toBe("sent");
    expect(logs.some((row) => row.channel === "whatsapp" && row.status === "sent")).toBe(true);
    expect(logs.some((row) => row.channel === "email" && row.status === "sent")).toBe(true);

    const second = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "cancelled" }, deps);
    expect(second.status).toBe("skipped");
    expect(logs.filter((row) => row.channel === "email" && row.status === "sent")).toHaveLength(1);
  });

  it("skips client email when the tenant toggle is off", async () => {
    const { deps, logs } = memoryDeps({
      loadSettings: async () => parseNotificationSettings({ quietHours: { enabled: false }, emailEnabled: false }),
    });
    const result = await dispatchNotification({ tenantId: "ten_1", appointmentId: "apt_1", event: "created" }, deps);
    expect(result.status).toBe("skipped");
    expect(logs.some((row) => row.channel === "email")).toBe(false);
  });
});

describe("trial email scheduling", () => {
  it("selects ending-soon two days before the 7-day trial end, then ended", () => {
    expect(trialEndsAt(CREATED).toISOString()).toBe("2026-12-27T10:00:00.000Z");
    expect(
      trialEmailEventForTenant({
        status: "trial",
        createdAt: CREATED,
        now: new Date("2026-12-24T10:00:00.000Z"),
      }),
    ).toBeNull();
    expect(
      trialEmailEventForTenant({
        status: "trial",
        createdAt: CREATED,
        now: new Date("2026-12-25T10:00:00.000Z"),
      }),
    ).toBe("trial_ending");
    expect(
      trialEmailEventForTenant({
        status: "trial",
        createdAt: CREATED,
        now: new Date("2026-12-27T10:00:00.000Z"),
      }),
    ).toBe("trial_ended");
    expect(
      trialEmailEventForTenant({
        status: "active",
        createdAt: CREATED,
        now: new Date("2026-12-28T10:00:00.000Z"),
      }),
    ).toBeNull();
  });

  it("sends each owner trial email once", async () => {
    const logs: Array<{ dedupeKey: string; status: string; event: string }> = [];
    const deps = {
      now: new Date("2026-12-25T10:00:00.000Z"),
      billingUrl: "https://example.test/dashboard/billing",
      loadTenants: async () => [
        { id: "ten_1", name: "Clinica Dentară Exemplu", createdAt: CREATED, subscriptionStatus: "trial" },
      ],
      loadOwners: async () => [{ id: "usr_1", email: "owner@example.com", name: "Owner" }],
      loadLanguage: async () => "en" as const,
      loadBusinessName: async () => "Clinica Dentară Exemplu",
      loadTimeZone: async () => "Europe/Bucharest",
      findLog: async (_tenantId: string, dedupeKey: string) => logs.find((row) => row.dedupeKey === dedupeKey) ?? null,
      writeLog: async (row: { dedupeKey: string; status: string; event: string }) => {
        const index = logs.findIndex((item) => item.dedupeKey === row.dedupeKey);
        if (index >= 0) logs[index] = row;
        else logs.push(row);
      },
      sendEmail: async () => ({ ok: true, skipped: false, providerMessageId: "email_trial", error: "" }),
    };
    const first = await scanAndDispatchTrialEmails(deps);
    const second = await scanAndDispatchTrialEmails(deps);
    expect(first).toMatchObject({ scanned: 1, sent: 1 });
    expect(second.sent).toBe(0);
    expect(logs.filter((row) => row.status === "sent" && row.event === "trial_ending")).toHaveLength(1);
  });

  it("records a skip when trial email env is missing", async () => {
    const logs: Array<{ status: string; error?: string }> = [];
    const summary = await scanAndDispatchTrialEmails({
      now: new Date("2026-12-28T10:00:00.000Z"),
      loadTenants: async () => [
        { id: "ten_1", name: "Demo Clinic", createdAt: CREATED, subscriptionStatus: "trial" },
      ],
      loadOwners: async () => [{ id: "usr_1", email: "owner@example.com", name: "Owner" }],
      loadLanguage: async () => "en",
      loadBusinessName: async () => "Demo Clinic",
      loadTimeZone: async () => "Europe/Bucharest",
      findLog: async () => null,
      writeLog: async (row) => {
        logs.push(row);
      },
      sendEmail: async () => ({ ok: false, skipped: true, providerMessageId: "", error: "email_not_configured" }),
    });
    expect(summary.skipped).toBe(1);
    expect(logs[0]).toMatchObject({ status: "skipped", error: "email_not_configured" });
  });
});
