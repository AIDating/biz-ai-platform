/** Server DSN, falling back to the public client DSN. Empty means monitoring is off. */
export function sentryServerDsn(): string {
  return (process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN || "").trim();
}

/** Browser DSN. Next.js inlines NEXT_PUBLIC_* at build time. */
export function sentryClientDsn(): string {
  return (process.env.NEXT_PUBLIC_SENTRY_DSN || "").trim();
}

export function isSentryServerEnabled(): boolean {
  return sentryServerDsn().length > 0;
}

export function isSentryClientEnabled(): boolean {
  return sentryClientDsn().length > 0;
}

export function isSentryBuildEnabled(): boolean {
  return Boolean(
    (process.env.SENTRY_DSN || "").trim() || (process.env.NEXT_PUBLIC_SENTRY_DSN || "").trim(),
  );
}

export function sentryRelease(): string | undefined {
  const release = (process.env.SENTRY_RELEASE || process.env.VERCEL_GIT_COMMIT_SHA || "").trim();
  return release || undefined;
}

export function sentryEnvironment(): string {
  return (
    (process.env.SENTRY_ENVIRONMENT || process.env.VERCEL_ENV || process.env.NODE_ENV || "development").trim() ||
    "development"
  );
}
