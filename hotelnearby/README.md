# Hotelnearby

Hotelnearby is a Next.js App Router application for discovering hotels, lodges and guesthouses, with provider accounts and an admin-managed directory.

## Requirements

- Node.js 22 or newer
- npm 10 or newer
- A Supabase project for authentication and database features

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the environment template:

   ```bash
   cp .env.example .env.local
   ```

3. Fill in the required values in `.env.local`. At minimum, configure:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `IP_HASH_SALT` (use a random secret of at least 32 characters)

   Keep server-only values out of `NEXT_PUBLIC_` variables. Never commit `.env.local` or paste secrets into chat.

4. Apply the SQL files in `supabase/migrations/` to your Supabase project in timestamp order. Do not apply migrations to production while developing or testing.

## Run locally

```bash
npm run dev
```

Open <http://localhost:3000>.

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
```

`npm run test:e2e` uses Playwright and starts the Next.js development server automatically. Install the browser once with:

```bash
npx playwright install chromium
```

Format the code with:

```bash
npm run format
```

## Environment validation

`lib/env.ts` validates browser-safe public configuration. `lib/env.server.ts` validates server-only configuration and imports `server-only`, so it cannot be included in a Client Component. A missing or invalid required variable produces an error listing the variable names.

## Shared utilities

- `lib/money.ts`: all stored money values are integer kobo.
- `lib/phone.ts`: Nigerian mobile numbers are normalized to E.164.
- `lib/slug.ts`: accent-insensitive slugs and async uniqueness checks.
- `lib/privacy.ts`: salted SHA-256 IP and daily visitor hashes; raw IP and user-agent values must never be persisted.
- `lib/rate-limit.ts`: service-role call to `rate_limit_hit()`; errors fail closed.
- `lib/result.ts`: typed server-action success and failure results.

## Create the first admin

1. In Supabase Dashboard, open **Authentication → Users → Add user**.
2. Create the owner account and enable **Auto confirm user**.
3. In **SQL Editor**, run the following statement with the exact email address used for that account:

   ```sql
   update public.profiles
   set role = 'admin'
   where email = 'you@example.com';
   ```

4. Confirm exactly one row was updated, then sign in at `/login`.

Admin privileges must only be granted by an authorized operator through the Supabase dashboard or SQL editor. Never expose an admin-role selector in public sign-up.

## Project conventions

- `app/` contains route files and route-level layouts only.
- Feature components live in `components/<feature>/`.
- Feature logic and schemas live in `lib/<feature>/`.
- Service-role Supabase code is server-only.
- Public write endpoints must rate-limit before doing work.
- Email sends must be queued and processed through the outbox.
- Never store raw IP addresses or user-agent strings.

## WP2: database setup and security tests

**Use a disposable Supabase project for development and security tests. Never run the destructive Vitest suite against production.** The project must have the eight original migrations plus any subsequent migrations applied.

### Link and apply migrations

Install the Supabase CLI, authenticate locally, then link the development project:

```bash
npx supabase login
npx supabase link --project-ref YOUR_NON_PRODUCTION_PROJECT_REF
export SUPABASE_PROJECT_REF=YOUR_NON_PRODUCTION_PROJECT_REF
export SUPABASE_PRODUCTION_PROJECT_REF=YOUR_PRODUCTION_PROJECT_REF
npm run db:push
```

`db:push` applies pending migration files in timestamp order. Review the CLI output and the Supabase migration history before continuing. The WP2 follow-up migration `20261202000009_storage_photo_limits.sql` closes a direct Storage upload bypass in migration 006; do not edit migrations 001–008.

### Refresh database types

Set `SUPABASE_PROJECT_REF` to the linked development project ref and `SUPABASE_PRODUCTION_PROJECT_REF` to the production project ref. The script refuses to generate against the production ref:

```bash
npm run db:types
```

This runs `supabase gen types typescript --linked --schema public` and writes `lib/supabase/database.types.ts`. The committed file is a migration-derived schema snapshot until this command can be run against the linked database. The browser, cookie-based server and service-role clients all use the `Database` generic.

### Run the real-database security suite

The suite creates disposable Supabase Auth users, exercises RLS, triggers, RPC grants and Storage policies, and deletes its users, claims, test posts, listings, enquiries, outbox rows and uploaded objects after the run. Supply a dedicated test project's values as shell environment variables (do not paste keys into chat):

```bash
export SUPABASE_TEST_URL=http://127.0.0.1:54321
export SUPABASE_TEST_ANON_KEY=YOUR_TEST_ANON_KEY
export SUPABASE_TEST_SERVICE_ROLE_KEY=YOUR_TEST_SERVICE_ROLE_KEY
export SUPABASE_TEST_PROJECT_REF=local
export SUPABASE_PRODUCTION_PROJECT_REF=YOUR_PRODUCTION_PROJECT_REF
export SUPABASE_TEST_ALLOW_DESTRUCTIVE=true
npm run test:db
```

For a hosted disposable test project, set `SUPABASE_TEST_URL` to its HTTPS URL and `SUPABASE_TEST_PROJECT_REF` to its project ref. The test suite requires an explicit production project ref and refuses to run if the target ref matches it. It also refuses to run in `NODE_ENV=production`.

The test suite expects migrations and seed data to be present, including the `listed` and `featured` plans and at least one active location. Use a project created solely for testing; tests create and delete users and rows.

### Admin role

Create the owner user in **Authentication → Users → Add user** with **Auto confirm user** enabled, then run this from the Supabase SQL Editor after confirming the email:

```sql
update public.profiles
set role = 'admin'
where email = 'you@example.com';
```

Verify exactly one row was updated. Role changes are intentionally blocked through the application API, including by existing admins.

## WP3: Design system and site shell

WP3 adds the Hotelnearby visual tokens, root-level Bricolage Grotesque and Figtree fonts, shared logo, reusable UI components, responsive public navigation/footer, essential-cookie notice, placeholder public pages and a temporary noindex `/design` component gallery. The gallery is scheduled for removal in WP16. The footer reads active launch towns from `locations` and public contact/social settings through `public_site_settings()`; empty settings are hidden.

See `WP3-REPORT.md` for the file inventory, assumptions and validation status.


## WP4: authentication completion

WP4 completes provider registration, neutral forgot-password and confirmation-resend flows, recovery-only password updates, the PKCE callback, global sign-out, and the shared `UserMenu` used by the public navbar and admin/provider layouts. Registration reads the current Terms version from `legal_documents`; the existing auth trigger still assigns the provider role. The provider business row remains part of WP5 onboarding.

For Playwright role tests, configure dedicated non-production accounts using the optional `E2E_PROVIDER_*`, `E2E_ADMIN_*`, and `E2E_SUSPENDED_*` values in `.env.local`. Never use production accounts or commit credentials. See `WP4-REPORT.md` for coverage and the checks that still require a connected non-production Supabase project.

## WP5: provider workspace, onboarding and free trial

WP5 adds the responsive provider dashboard shell, a three-step provider profile setup, editable business profile, plan-state banner, and data-backed overview checklist/metrics. Provider dashboard routes are gated until a `providers` row exists; `/provider/onboarding` remains accessible to an active provider without that row. Optional logos are resized in the browser to WebP under 100 KB and uploaded to `provider-logos/<user id>/<file>`.

Migration `20261202000010_provider_onboarding.sql` adds the provider town reference, permits own-folder logo uploads before a trial, and adds a database-side free-trial attempt limit. Apply migrations 001–010 in order to a non-production Supabase project before testing. The billing route is completed in WP10. See `WP5-REPORT.md` for implementation and verification status.

## WP6 — Provider listing management

The provider workspace now includes the listing manager at `/provider/listings`, a tabbed editor at `/provider/listings/new` and `/provider/listings/[id]`, server-action writes with Zod validation, unique slug generation, and a forward-only slug-lock migration (`20261202000011_listing_slug_lock.sql`). Listing photos are resized in the browser, then uploaded by a server action to `listing-images/<user id>/<listing id>/<uuid>.webp`; the action inserts the public URL and metadata row. Database RLS and the existing listing/photo quota triggers remain the final ownership and plan-limit guards.

Before release, apply migrations 001–011 to a disposable non-production Supabase project, regenerate database types, install dependencies, and run `npm test`, `npm run test:db`, `npm run test:e2e`, lint, typecheck and build. The WP6 browser tests use the non-production `E2E_PROVIDER_EMAIL` and `E2E_PROVIDER_PASSWORD` account variables.

## WP7: visitor experience

WP7 adds public `/accommodations` search with URL-persisted filters, server-rendered first-page results and append pagination, active-town pages at `/locations/[slug]`, and public accommodation detail pages. Near me uses browser geolocation and Haversine sorting over already-loaded results; the permission is never requested during page load. Public routes use a stateless anon Supabase client so a provider's authenticated RLS access cannot leak drafts into visitor results.

Visitor enquiries are Zod-validated server actions, honeypot protected, rate-limited to five per hour per salted IP hash and inserted through an anon-key client without selecting the inserted row. `/api/events` validates live listings, rate-limits and inserts view/call/WhatsApp/share events using the service role and daily visitor hashes. The provider editor now links to a private, ownership-checked preview route. See `WP7-REPORT.md` for implementation decisions and verification limitations.

## WP8: public marketing and legal pages

WP8 adds the data-backed homepage and pricing page, About and Contact pages, safe Markdown rendering for current Terms and Privacy documents, and date-aware accommodation search links. Contact messages are rate-limited and stored server-side. See `WP8-REPORT.md` for implementation and verification status.

## WP9: email outbox and scheduled jobs

WP9 uses Resend for transactional delivery and the existing database-triggered enquiry outbox. Apply migration `20261202000012_email_outbox_jobs.sql` after migrations 001–011. WP10 and WP11 then add migrations 013 and 014 in order. Configure `RESEND_API_KEY`, `EMAIL_FROM`, `NEXT_PUBLIC_SITE_URL` and `CRON_SECRET` in the deployment environment. Verify the sender domain in Resend before enabling production delivery.

Both cron routes require `Authorization: Bearer $CRON_SECRET`. `vercel.json` uses once-daily schedules so the configuration is deployable on Vercel Hobby. Vercel Pro supports a one-minute minimum interval; on Pro, change `/api/cron/emails` to `*/10 * * * *` for a ten-minute retry sweep. Enquiry and new-provider welcome messages also trigger best-effort outbox processing after the user-facing response. See `WP9-REPORT.md` for the scheduler decision and operational details.


## WP10: Paystack billing

WP10 adds Paystack checkout, signed webhook processing, payment history, scheduled subscription changes and early-bird conversion. Apply migration `20261202000013_paystack_billing.sql` after migrations 001–012. Configure test-mode Paystack credentials and the webhook signing secret before staging verification. See `WP10-REPORT.md`.

## WP11: provider enquiries and analytics

WP11 completes the provider inbox at `/provider/enquiries` with status tabs, search, listing filters, unread/read state, guest contact actions and provider-scoped status updates. Featured analytics at `/provider/analytics` report listing views, call/WhatsApp taps, shares and enquiry conversion for 7, 30 and 90 days; Listed providers see the upgrade preview. Apply migration `20261202000014_dedupe_daily_listing_views.sql` after migration 013. The migration enforces one view per visitor per listing per UTC day; authenticated provider and admin visits are excluded by the event endpoint. No chart dependency is added. See `WP11-REPORT.md` for staging checks and current validation limits.

## WP14 AI configuration

AI requests use the official OpenAI TypeScript SDK and Responses API from server-only code. Configure `OPENAI_API_KEY`, `OPENAI_MODEL` (default `gpt-6.2-sol`) and `AI_MONTHLY_BUDGET_CAP` in the server environment. Never expose these variables with a `NEXT_PUBLIC_` prefix. See `WP14-REPORT.md` for feature coverage, privacy controls, migration and validation status.


## WP15: public Hotelnearby assistant

WP15 adds a floating assistant to the public site shell only. The accessible dialog is keyboard operable, traps focus while open, closes with Escape, and becomes a mobile bottom sheet. Conversation state stays in component memory in the open browser tab; no chat transcript or IP address is stored. The server records only an aggregate daily request count.

`POST /api/chat` validates the last eight messages (500 characters each), applies salted-IP-hash limits of 30 requests per ten minutes and five first-message requests per ten minutes, and calls the OpenAI Responses API with `store: false` and exactly two tools: `search_listings` and `get_site_info`. Listing search uses a stateless anon-key Supabase client, approved/unpaused listings, active locations and provider active-access checks. Site information is restricted to active plan rows, `public_site_settings()` and `lib/chat/knowledge.ts`. The UI presents listing cards and an enquiry dialog prefilled with the visitor's request; the assistant cannot create bookings or accept payments.

Apply `supabase/migrations/20261209000018_wp15_chat_usage.sql` before deployment. Configure `OPENAI_API_KEY` and `OPENAI_MODEL` on the server. Before publishing the Privacy Policy in `/admin/legal`, add the OpenAI processing disclosure shown on that page. See `WP15-REPORT.md` for the exact wording and verification status.

## WP16 — SEO, accessibility and release polish

WP16 adds dynamic sitemap/robots metadata, generated Open Graph images (`/og`), JSON-LD structured data, public-data cache tags, route skeletons, error/offline pages, mobile form sizing, reduced-motion and focus styles, and optional PII-scrubbed Sentry monitoring. See [`WP16-REPORT.md`](./WP16-REPORT.md) for the implementation summary and the staging verification checklist.

Set `NEXT_PUBLIC_SITE_URL` to the final HTTPS domain before deployment. To enable Sentry, configure `SENTRY_DSN` and/or `NEXT_PUBLIC_SENTRY_DSN`; monitoring remains disabled without a DSN. No slug-history migration was added; obtain approval before introducing one for old listing slug redirects.

## WP18: production launch preparation

`docs/RUNBOOK.md` documents production deploy, guarded migration application, key rotation, admin access, webhook recovery, backup restore, and provider outages. `docs/PRODUCTION-LAUNCH-CHECKLIST.md` records every external production task and its handoff status. The production database command is intentionally separate (`npm run db:push:production`) and requires an exact production project-ref match plus typed confirmation; the ordinary database push remains blocked from production. Paystack plan setup requires explicit `PAYSTACK_MODE=test|live`; live setup also requires `--confirm-live`, a live secret key, HTTPS site URL and the declared production Supabase project ref. WP18 migration `20261209000020_wp18_paystack_refunds.sql` adds refund lifecycle data to payment history; refund webhook states are reflected separately from the original charge status.
