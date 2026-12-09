# WP9 implementation report — Email and scheduled jobs

## Implemented

- Resend SDK wrapper in `lib/email/send.ts`; `EMAIL_FROM` is the sender identity. In development, an unset `RESEND_API_KEY` skips delivery and emits only a generic log line (no recipient, subject, body, phone or email address).
- Nine HTML + plain-text templates: `new_enquiry`, `welcome`, `trial_ending`, `payment_failed`, `early_bird_ending`, `listing_approved`, `listing_rejected`, `subscription_activated`, and `subscription_cancelled`.
- Absolute internal links are built from `NEXT_PUBLIC_SITE_URL`.
- `queueEmail()` supports optional dedupe keys. Enquiry notifications remain exclusively database-triggered; the enquiry action does not enqueue a second row.
- `processOutbox()` claims up to 50 rows through one atomic SQL RPC using `FOR UPDATE SKIP LOCKED`; it increments attempts while claiming, marks sent rows with `sent_at`, retries failures, and marks the fifth failed attempt terminal. A 15-minute lease recovers abandoned worker claims. Each Resend request also uses the stable outbox-row id as an idempotency key to protect against a send succeeding just before a worker loses its database acknowledgement (Resend retains keys for 24 hours).
- The enquiry server action schedules a best-effort `processOutbox(10)` with Next.js `after()`, so Resend does not block the visitor response. New provider registrations also queue a deduplicated welcome email and process it after the response.
- Protected `/api/cron/emails` and `/api/cron/daily` routes require `Authorization: Bearer <CRON_SECRET>` (or the dedicated `x-cron-secret` header) and return 401 for missing/invalid credentials.
- The daily route expires subscriptions, prunes rate-limit rows, queues trial reminders three days before trial end and early-bird reminders 30 days before end, then attempts to process the newly queued messages.
- Reminder deduplication is enforced by a unique `dedupe_key` per subscription and reminder type, so rerunning the daily route cannot enqueue duplicates.
- Added `vercel.json` schedules and the WP9 migration `20261202000012_email_outbox_jobs.sql`.

## Scheduler choice

The repository is a Next.js project deployed on Vercel. I selected Vercel Cron rather than adding a second scheduler in Supabase because it invokes the existing authenticated route directly and does not require enabling `pg_cron`, `pg_net`, or storing a second copy of the cron secret in Supabase Vault.

The Vercel documentation currently states Hobby allows at most one run per day per cron job (with up to 59 minutes of timing variance), while Pro and Enterprise allow a minimum one-minute interval. The account's actual plan cannot be read from this repository, so `vercel.json` uses a daily schedule for both routes; this is safe for Hobby. If the project is on Pro, change only the `/api/cron/emails` expression to `*/10 * * * *` to get the requested retry sweep. Enquiry emails are still processed immediately in the background after insertion.

Reference: https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing

## Required production configuration

- `RESEND_API_KEY`: Resend API key.
- `EMAIL_FROM`: `Hotelnearby <notifications@your-verified-domain.com>` using a domain verified in Resend.
- `NEXT_PUBLIC_SITE_URL`: canonical production URL.
- `CRON_SECRET`: long random secret; Vercel Cron sends it as a Bearer authorization header when configured.
- Apply migration `20261202000012_email_outbox_jobs.sql` to the Supabase project before deploying this code.

## WP12 follow-up

The outbox remains admin-readable through the existing RLS policy. WP12 should add an admin-only screen for recent rows, attempts, sent timestamps, failures, and safe error summaries. Do not expose recipient addresses or payload details to providers or public visitors.

## Verification status

- Template and cron-secret comparison unit tests added in `lib/email/templates/index.test.ts` and `lib/email/cron-auth.test.ts`.
- Source syntax/import checks and ZIP integrity are run before packaging.
- A live Resend send, Supabase migration execution, concurrency test against PostgreSQL, Next.js typecheck, and production build require the project's configured services/dependencies and are not claimed as passed here.

Additional local checks on this packaged source: TypeScript transpilation syntax-checked 182 `.ts`/`.tsx` files with zero syntax diagnostics; all local `@/` and relative imports resolve; `package.json` and `vercel.json` parse as valid JSON. `npm test -- --run` and `npm run build` could not execute because this workspace has no `node_modules` (`vitest: not found`, `next: not found`). The earlier dependency install attempt was blocked by npm registry DNS (`EAI_AGAIN`).
