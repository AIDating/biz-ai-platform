import { isSentryServerEnabled } from "./dsn";

/** Report an unexpected server error. No-op when no Sentry DSN is configured. */
export function captureException(error: unknown, tags?: Record<string, string>): void {
  if (!isSentryServerEnabled()) return;
  void import("@sentry/nextjs")
    .then((Sentry) => {
      Sentry.captureException(error, tags ? { tags } : undefined);
    })
    .catch(() => undefined);
}
