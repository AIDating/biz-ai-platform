# WhatsApp, SMS, and email notifications

Appointment notifications (created, confirmed, 24h/2h reminders, cancelled) are sent by the app after booking changes and by the reminder scanner at `/api/cron/reminders`. WhatsApp and SMS stay on the existing fallback order. Email is a separate channel: it is sent in addition to WhatsApp/SMS when the tenant toggle is on and the client has an email address.

The same cron also sends owner emails for trial ending soon (2 days before the 7-day trial ends) and trial ended. Those messages link to `/dashboard/billing`.

## What is sent when

| Event | Who | When |
| --- | --- | --- |
| `created` | Client | After a booking is saved, if the client has an email and email notifications are on |
| `confirmed` | Client | When the appointment status becomes confirmed |
| `reminder_24h` / `reminder_2h` | Client | Reminder cron, using the same windows, quiet hours, and `NotificationLog` dedupe as WhatsApp/SMS |
| `cancelled` | Client | When the appointment status becomes cancelled |
| `trial_ending` | Business owner | Cron, from 2 days before `Tenant.createdAt + 7 days`, while status is still `trial` |
| `trial_ended` | Business owner | Cron, once `Tenant.createdAt + 7 days` has passed and status is still `trial` |

Client emails use the tenant notification language (RO/EN) and the business name. A reschedule changes `startsAt`, so reminder dedupe keys can send again. Confirmed/cancelled cycles follow the existing WhatsApp/SMS rules.

## Email provider

Sends go through a small provider interface in `src/lib/notifications/providers/email.ts`. The default adapter is Resend (`POST https://api.resend.com/emails`). Both of these environment variables must be set or every email is skipped:

- `RESEND_API_KEY`
- `EMAIL_FROM`

If either value is missing, the send is skipped, `NotificationLog` records `skipped` with `email_not_configured`, and the Notifications page shows **Email not configured**. The app does not record a fake send.

Owner trial emails use the same env gate. They are not controlled by the per-tenant client-email toggle.

No schema migration is required: `NotificationLog.channel` already accepts `email`, and the tenant toggle is stored in the existing notifications `Integration.configJson`.

## Cron authentication

`/api/cron/reminders` requires `Authorization: Bearer <CRON_SECRET>`.

1. Set `CRON_SECRET` in the Vercel **Production** environment for this project.
2. Set the same value as the GitHub Actions repository secret `CRON_SECRET`.
3. Optional: set the GitHub Actions repository variable `REMINDERS_CRON_URL` if the production URL is not `https://biz-ai-platform.vercel.app/api/cron/reminders`.

Do not commit the secret. The reminder route returns 503 when `CRON_SECRET` is unset and 401 when the bearer token is missing or wrong.

## Schedules

- **Vercel Cron** (`vercel.json`): once daily at `0 6 * * *`. This is valid on the Hobby plan and acts as a safety net.
- **GitHub Actions** (`.github/workflows/reminders-cron.yml`): every 30 minutes (`*/30 * * * *`) and on `workflow_dispatch`. The job calls the production reminder URL with `CRON_SECRET`. If the GitHub secret is empty, the workflow logs a skip message and exits 0.

GitHub scheduled workflows run only from the repository default branch (`main`). After this change is merged, the 30-minute caller starts from `main`. Until then, use **Actions → Reminders cron → Run workflow** only after the workflow file exists on the default branch, or trigger the production URL with the bearer token.

## Local checks

Use local Postgres only. Do not point reminder tests or migrations at a production database.
