import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const sentryDsn = (process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN || "").trim();
const sentryAuthToken = (process.env.SENTRY_AUTH_TOKEN || "").trim();

export default sentryDsn
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: sentryAuthToken || undefined,
      silent: true,
      telemetry: false,
      sourcemaps: {
        upload: Boolean(sentryAuthToken),
        delete: true,
      },
      widenClientFileUpload: Boolean(sentryAuthToken),
    })
  : nextConfig;
