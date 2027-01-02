import { describe, expect, it } from "vitest";
import { isSentryBuildEnabled, isSentryClientEnabled, isSentryServerEnabled } from "@/lib/monitoring/dsn";
import { scrubSentryBreadcrumb, scrubSentryEvent } from "@/lib/monitoring/scrub";

describe("Sentry env gating", () => {
  it("stays off when no DSN is configured", () => {
    const previousServer = process.env.SENTRY_DSN;
    const previousClient = process.env.NEXT_PUBLIC_SENTRY_DSN;
    delete process.env.SENTRY_DSN;
    delete process.env.NEXT_PUBLIC_SENTRY_DSN;
    expect(isSentryServerEnabled()).toBe(false);
    expect(isSentryClientEnabled()).toBe(false);
    expect(isSentryBuildEnabled()).toBe(false);
    if (previousServer === undefined) delete process.env.SENTRY_DSN;
    else process.env.SENTRY_DSN = previousServer;
    if (previousClient === undefined) delete process.env.NEXT_PUBLIC_SENTRY_DSN;
    else process.env.NEXT_PUBLIC_SENTRY_DSN = previousClient;
  });
});

describe("scrubSentryEvent", () => {
  it("drops user identity, cookies, bodies, auth headers, and query strings", () => {
    const event = scrubSentryEvent({
      user: { email: "ana.pop@example.com", username: "Ana Pop", ip_address: "1.2.3.4" },
      request: {
        url: "https://redline.example/api/widget/pk_demo?visitorKey=abc&phone=0722123456",
        query_string: "phone=0722123456",
        cookies: { session: "secret-cookie" },
        data: { name: "Ana Pop", phone: "0722123456", message: "Vreau o programare" },
        headers: {
          cookie: "session=secret-cookie",
          authorization: "Bearer super-secret-token",
          "x-hub-signature-256": "sha256=abc",
          "content-type": "application/json",
        },
      },
    });

    expect(event.user).toBeUndefined();
    expect(event.request?.cookies).toBeUndefined();
    expect(event.request?.data).toBeUndefined();
    expect(event.request?.query_string).toBe("[Filtered]");
    expect(event.request?.url).toBe("https://redline.example/api/widget/pk_demo");
    expect(event.request?.headers?.cookie).toBe("[Filtered]");
    expect(event.request?.headers?.authorization).toBe("[Filtered]");
    expect(event.request?.headers?.["x-hub-signature-256"]).toBe("[Filtered]");
    expect(event.request?.headers?.["content-type"]).toBe("application/json");
  });

  it("redacts client names, phones, emails, and transcript fields in extras and breadcrumbs", () => {
    const event = scrubSentryEvent({
      extra: {
        clientName: "Ana Pop",
        phone: "0722 123 456",
        message: "Ma numesc Ana, telefon 0722123456",
        transcript: "Bună, sunt Ana",
        route: "/api/widget",
      },
      breadcrumbs: [
        {
          category: "console",
          message: "inbound from ana.pop@example.com / 0722123456",
          data: { text: "vreau maine la 10", visitor: "wa-40722123456" },
        },
      ],
      exception: {
        values: [{ type: "Error", value: "Failed for visitor at 0722123456" }],
      },
    });

    expect(event.extra?.clientName).toBe("[Filtered]");
    expect(event.extra?.phone).toBe("[Filtered]");
    expect(event.extra?.message).toBe("[Filtered]");
    expect(event.extra?.transcript).toBe("[Filtered]");
    expect(event.extra?.route).toBe("/api/widget");
    expect(event.breadcrumbs?.[0]?.message).toContain("[redacted-email]");
    expect(event.breadcrumbs?.[0]?.message).toContain("[redacted-phone]");
    expect(event.breadcrumbs?.[0]?.data?.text).toBe("[Filtered]");
    expect(event.breadcrumbs?.[0]?.data?.visitor).toBe("[Filtered]");
    expect(event.exception?.values?.[0]?.value).toContain("[redacted-phone]");
    expect(JSON.stringify(event)).not.toContain("0722123456");
    expect(JSON.stringify(event)).not.toContain("ana.pop@example.com");
    expect(JSON.stringify(event)).not.toContain("Vreau o programare");
  });

  it("redacts bearer tokens that appear in free text", () => {
    const crumb = scrubSentryBreadcrumb({
      message: "cron Authorization Bearer abc.def-ghi",
    });
    expect(crumb.message).toBe("cron Authorization Bearer [redacted]");
  });

  it("strips query secrets from breadcrumb URLs", () => {
    const event = scrubSentryEvent({
      breadcrumbs: [
        {
          category: "fetch",
          message: "GET https://redline.example/api/widget/pk_demo?token=super-secret-token",
          data: {
            url: "https://redline.example/login?session=abc123",
            from: "/dashboard?phone=0722123456",
            to: "https://redline.example/api/channels/whatsapp/pk_demo?hub.verify_token=verify-me",
          },
        },
      ],
    });

    expect(event.breadcrumbs?.[0]?.message).toBe("GET https://redline.example/api/widget/pk_demo");
    expect(event.breadcrumbs?.[0]?.data?.url).toBe("https://redline.example/login");
    expect(event.breadcrumbs?.[0]?.data?.from).toBe("/dashboard");
    expect(event.breadcrumbs?.[0]?.data?.to).toBe(
      "https://redline.example/api/channels/whatsapp/pk_demo",
    );
    expect(JSON.stringify(event)).not.toContain("super-secret-token");
    expect(JSON.stringify(event)).not.toContain("verify-me");
    expect(JSON.stringify(event)).not.toContain("0722123456");
  });
});
