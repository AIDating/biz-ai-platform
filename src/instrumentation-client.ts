import * as Sentry from "@sentry/nextjs";
import { isSentryClientEnabled, sentryClientDsn } from "@/lib/monitoring/dsn";
import { sentrySharedOptions } from "@/lib/monitoring/options";

if (isSentryClientEnabled()) {
  Sentry.init({
    ...sentrySharedOptions(sentryClientDsn()),
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
  });
}
