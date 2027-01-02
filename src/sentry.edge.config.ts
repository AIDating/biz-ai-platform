import * as Sentry from "@sentry/nextjs";
import { isSentryServerEnabled, sentryServerDsn } from "@/lib/monitoring/dsn";
import { sentrySharedOptions } from "@/lib/monitoring/options";

if (isSentryServerEnabled()) {
  Sentry.init(sentrySharedOptions(sentryServerDsn()));
}
