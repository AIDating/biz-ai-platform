# WhatsApp and SMS notifications

Appointment notifications (created, confirmed, 24h/2h reminders, cancelled) are sent by the app after booking changes and by the reminder scanner at `/api/cron/reminders`.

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
