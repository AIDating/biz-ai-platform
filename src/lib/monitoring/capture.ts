import { isSentryServerEnabled } from "./dsn";

async function flushSentry(flush: (timeout?: number) => Promise<boolean>): Promise<void> {
  try {
    const { after } = await import("next/server");
    after(() => flush(2000));
  } catch {
    await flush(2000);
  }
}

/** Report an unexpected server error. No-op when no Sentry DSN is configured. */
export async function captureException(error: unknown, tags?: Record<string, string>): Promise<void> {
  if (!isSentryServerEnabled()) return;
  try {
    const Sentry = await import("@sentry/nextjs");
    Sentry.captureException(error, tags ? { tags } : undefined);
    await flushSentry((timeout) => Promise.resolve(Sentry.flush(timeout)));
  } catch {
    // Monitoring must never change the request outcome.
  }
}
