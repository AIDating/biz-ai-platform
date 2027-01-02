# Error monitoring and uptime

RedLine runs on Vercel Hobby, where runtime logs are kept for about one hour. Sentry keeps errors after that window so the owner can see bugs before customers report them.

Monitoring is **off** until a DSN is set. With no DSN, the SDK does not initialize, `beforeSend` never runs, and the production build stays on the current Next.js config.

## What is captured

When a DSN is present, Sentry records:

- Unhandled errors in App Router route handlers, Server Components, and Server Actions (`onRequestError`)
- Cron failures on `/api/cron/reminders`
- Swallowed webhook failures on WhatsApp and Phone AI (Twilio-compatible) after the handler already returned a safe reply
- Client render errors through `app/global-error.tsx` and the dashboard error boundary
- `proxy.ts` request errors on the Node.js runtime used by Next.js 16

Session Replay, tracing, request bodies, cookies, and default user IP collection stay off.

## Environment variable names

Set these in Vercel. Names only — never commit values.

| Name | Where | Purpose |
| --- | --- | --- |
| `SENTRY_DSN` | Server | Server, cron, webhook, and proxy errors |
| `NEXT_PUBLIC_SENTRY_DSN` | Server and browser | Client errors. Use the same DSN as `SENTRY_DSN` |
| `SENTRY_AUTH_TOKEN` | Build | Upload source maps. Optional; without it, events still arrive with minified stacks |
| `SENTRY_ORG` | Build | Sentry organization slug for source map upload |
| `SENTRY_PROJECT` | Build | Sentry project slug for source map upload |
| `SENTRY_RELEASE` | Optional | Override the release name. Defaults to `VERCEL_GIT_COMMIT_SHA` |
| `SENTRY_ENVIRONMENT` | Optional | Override the environment. Defaults to `VERCEL_ENV` |

`NEXT_PUBLIC_SENTRY_DSN` is inlined at build time. After adding or changing it, redeploy.

Hobby preview and production builds succeed with every name above unset.

## Create the Sentry project

1. Create a free account at [https://sentry.io](https://sentry.io).
2. Create a project and choose **Next.js**.
3. Copy the DSN from **Project Settings → Client Keys (DSN)**.
4. In Vercel, add `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` for Preview and Production. Do not put the DSN in git.
5. Optional source maps: create an auth token under **Settings → Auth Tokens** with `project:releases` and `org:read`. Add `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, and `SENTRY_PROJECT` as Vercel build variables.
6. Redeploy. Trigger a test error only on a preview if you need to confirm delivery.

## PII scrubbing

A `beforeSend` scrubber runs on every event:

- Drops `user`, cookies, request bodies, and query strings
- Filters `Authorization`, cookie, webhook signature, and token headers
- Replaces client names, phones, emails, message/transcript fields, and bearer tokens

Do not turn Session Replay on: the dashboard and widget show client names, phones, and conversation text.

## Health endpoint

`GET /api/health` checks database connectivity with `SELECT 1`.

Successful response:

```json
{ "status": "ok", "db": "ok" }
```

If the database is unreachable the route returns HTTP 503 and `{ "status": "error", "db": "unavailable" }`. The body never includes connection strings, hostnames, or error text.

`DATABASE_URL` is currently set on Vercel **Production** only. A Preview deployment without that variable correctly returns 503 from `/api/health`. Point the uptime monitor at the production URL.

## Free uptime monitoring

Point a free uptime checker at the production health URL, for example `https://<your-production-host>/api/health`.

Recommended free options:

1. [UptimeRobot](https://uptimerobot.com) — free HTTP monitor, 5-minute interval. Alert to the owner email when the status is not 200.
2. [Better Stack Uptime](https://betterstack.com/uptime) — free plan with email alerts.
3. [cron-job.org](https://cron-job.org) — free scheduled GET if you only need a ping.

Use HTTP GET, expect status 200, and alert after two consecutive failures so a single cold start does not page. Do not put secrets in the monitor URL.

Vercel Hobby already runs `/api/cron/reminders` once a day. That cron is not an uptime check; keep a separate monitor on `/api/health`.
