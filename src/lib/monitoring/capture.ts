import { isSentryServerEnabled } from "./dsn";

/** Report an unexpected server error. No-op when no Sentry DSN is configured. */
export async function captureException(error: unknown, tags?: Record<string, string>): Promise<void> {
  if (!isSentryServerEnabled()) return;
  try {
    const Sentry = await import("@sentry/nextjs");
    Sentry.captureException(error, tags ? { tags } : undefined);
    await Sentry.flush(2000);
  } catch {
    // Monitoring must never change the request outcome.
  }
}
