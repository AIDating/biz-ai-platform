import type { BrowserOptions, EdgeOptions, NodeOptions } from "@sentry/nextjs";
import { sentryEnvironment, sentryRelease } from "./dsn";
import { scrubSentryBreadcrumb, scrubSentryEvent } from "./scrub";

type SharedOptions = Pick<
  NodeOptions & EdgeOptions & BrowserOptions,
  | "dsn"
  | "enabled"
  | "environment"
  | "release"
  | "tracesSampleRate"
  | "dataCollection"
  | "beforeSend"
  | "beforeBreadcrumb"
  | "maxBreadcrumbs"
>;

/** Shared init: errors only, no default PII, scrubber on every event. */
export function sentrySharedOptions(dsn: string): SharedOptions {
  return {
    dsn,
    enabled: dsn.length > 0,
    environment: sentryEnvironment(),
    release: sentryRelease(),
    tracesSampleRate: 0,
    maxBreadcrumbs: 30,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { request: false, response: false },
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      hostName: false,
      stackFrameVariables: false,
    },
    beforeSend(event) {
      return scrubSentryEvent(event);
    },
    beforeBreadcrumb(breadcrumb) {
      return scrubSentryBreadcrumb(breadcrumb);
    },
  };
}
