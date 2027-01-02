import { isSentryServerEnabled } from "@/lib/monitoring/dsn";

export async function register() {
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
    return;
  }

  await import("./sentry.server.config");

  const { ensureConstraints } = await import("./lib/db");
  try {
    await ensureConstraints();
  } catch (error) {
    console.error("Database constraints were not applied yet.", error);
    if (isSentryServerEnabled()) {
      const { captureException } = await import("./lib/monitoring/capture");
      await captureException(error, { area: "db-constraints" });
    }
  }
}

export async function onRequestError(
  ...args: Parameters<typeof import("@sentry/nextjs").captureRequestError>
) {
  if (!isSentryServerEnabled()) return;
  const Sentry = await import("@sentry/nextjs");
  return Sentry.captureRequestError(...args);
}
