# WP18 — Production deployment and launch checklist

**Status at handoff: NOT LAUNCHED.** No production Supabase, Vercel, DNS, Paystack, Resend, OpenAI, Sentry, or Google Search Console credentials/access were provided to this workspace. No live payment, production database mutation, DNS change, or public deployment has been performed. “Done” below means the repository preparation/documentation exists, not that the external production operation has happened.

## Repository preparation

- [x] Production deployment and recovery runbook written at `docs/RUNBOOK.md`.
- [x] Production launch checklist and evidence/status record created.
- [x] Dedicated production migration command added: `npm run db:push:production`; it checks the configured and linked project refs and requires typed confirmation.
- [x] Existing ordinary `npm run db:push` remains guarded against the production project.
- [x] Paystack plan setup now requires explicit `PAYSTACK_MODE=test|live`; live mode requires `sk_live_…`, HTTPS `NEXT_PUBLIC_SITE_URL`, a matching declared production Supabase ref, and `--confirm-live`.
- [x] Paystack refund webhook lifecycle handling and provider/admin billing-history display added; migration `20261209000020_wp18_paystack_refunds.sql` must be applied before live refund verification. This release records one refund lifecycle per payment row, not a multi-partial-refund ledger.
- [x] Existing Vercel Cron configuration retained: email/outbox/webhook sweep at 06:10 UTC daily and daily maintenance at 06:20 UTC.
- [x] Production environment-variable inventory documented; no real credentials included.

## Production Supabase

- [ ] Create a dedicated production Supabase project, separate from staging/CI. Record the project ref securely.
- [ ] Confirm the staging/disposable project refs differ from production; retain the production-target guard variables in CI.
- [ ] Apply all migrations through the guarded production command after verifying the linked project ref. Current repository includes migrations through `20261209000020_wp18_paystack_refunds.sql`.
- [ ] Verify RLS is enabled on every public table with the WP17 database audit RPC/test; live query has not been run.
- [ ] Create and confirm the owner Auth account; grant `profiles.role='admin'` and `status='active'` through the Supabase SQL editor.
- [ ] Set production Auth Site URL and exact HTTPS redirect allowlist entries.
- [ ] Enable email/password; disable non-email providers; enable email confirmations.
- [ ] Configure custom SMTP via the verified domain/Resend SMTP credentials.
- [ ] Verify production Storage buckets, policies, and photo upload behavior.

## Hosting and domain

- [ ] Confirm Vercel as the production host (or explicitly identify the alternative host).
- [ ] Link the correct Git repository, production branch, and Vercel project.
- [ ] Add production environment variables with correct scopes; confirm no test secrets or E2E fixtures are in Production.
- [ ] Attach the custom domain, publish Vercel-provided DNS records, verify domain ownership and HTTPS certificate.
- [ ] Set `NEXT_PUBLIC_SITE_URL` to the canonical HTTPS domain and redeploy.
- [ ] Confirm the deployed commit, redirects, canonical domain, headers, and runtime logs.
- [ ] Confirm both cron schedules are registered and run successfully with the production `CRON_SECRET`.
- [ ] Confirm `/api/webhooks/paystack` is configured as the live webhook URL on the Paystack dashboard.

## Paystack live

- [ ] Complete merchant verification and enable live mode.
- [ ] Store `sk_live_…` and the live webhook signing secret only in Vercel Production.
- [ ] Run `npm run paystack:setup -- --confirm-live` from a protected production setup environment after checking all guards.
- [ ] Verify all four live plan codes and approved prices are stored on production `plans` rows.
- [ ] Verify webhook signature, deduplication, async processing, cron retry, payload redaction, and each refund lifecycle state in production.
- [ ] With explicit owner approval, make one real smallest-plan payment using an owner-controlled account.
- [ ] Refund that transaction in the Paystack dashboard; verify `refund.pending` / `refund.processing` / `refund.processed` (or the actual delivered sequence) and confirm the provider billing history shows the refund amount, status, and reference. Verify `refund.failed` leaves the original successful charge intact.
- [ ] Reconcile the payment, refund, subscription status, and provider access; retain Paystack references in the controlled launch record.

## Email and DNS

- [ ] Verify sending domain in Resend.
- [ ] Publish provider-issued SPF and DKIM records; verify domain status.
- [ ] Publish DMARC and review aggregate reports; confirm there is one SPF record.
- [ ] Configure Supabase custom SMTP and branded sender.
- [ ] Test Supabase confirmation and password-reset emails.
- [ ] Test all app email templates: welcome, confirmation resend, enquiry, trial reminders, early-bird reminders/conversion, payment success/failure, and admin notifications where enabled.
- [ ] Verify links use the production HTTPS domain and check inbox/spam placement across mailbox providers.

## Backups and monitoring

- [ ] Enable production Supabase backups/PITR appropriate to the selected plan and record retention.
- [ ] Restore a backup to a separate scratch project; validate schema, critical rows, auth references, storage files and application connectivity; record RPO/RTO. Do not restore over production for the test.
- [ ] Configure Vercel and/or Sentry runtime error alerts.
- [ ] Configure independent uptime checks and alerts for site availability, 5xx spikes, cron failures, webhook backlog, email failures and database availability.
- [ ] Configure OpenAI platform usage/budget alerts and verify the app-level `AI_MONTHLY_BUDGET_CAP`.
- [ ] Test alert delivery to the monitored owner channel.

## Content and business data

- [ ] Obtain owner permission and photo usage rights for every property.
- [ ] Publish 10–20 real hotels across Ilorin, Offa and Omu-Aran; verify contacts, amenities, pricing and real photos.
- [ ] Publish and verify the Ilorin, Offa and Omu-Aran town pages.
- [ ] Publish three original blog posts and three journal entries.
- [ ] Replace placeholder legal content with lawyer-reviewed Privacy Policy, Terms and required provider/payment notices.
- [ ] Set real contact details and social links in admin settings.
- [ ] Confirm early-bird availability, cap and prices are approved and configured.

## Production QA and search launch

- [ ] Run the complete Playwright suite against production-like non-production data and a non-production Supabase project.
- [ ] Run approved non-destructive production smoke tests with dedicated accounts; never run destructive DB tests on production.
- [ ] Run Lighthouse on desktop/mobile for homepage, town pages, accommodation list/detail, pricing, blog and contact; record scores and remediate blockers.
- [ ] Test every confirmation/reset/email link end-to-end.
- [ ] Confirm `/admin-login`, `/admin/login`, `/login/admin`, `/signin` and `/administrator` redirect to `/login`.
- [ ] Confirm signed-out visitors and provider users cannot access `/admin`; verify server actions also reject non-admins.
- [ ] Verify `/robots.txt` and `/sitemap.xml` use the production domain, exclude private/staging URLs, and include public approved content only.
- [ ] Submit the production sitemap in Google Search Console and monitor indexing/report errors.
- [ ] Verify mobile layout, forms, enquiry delivery, provider onboarding, billing, email delivery, cron jobs and webhook processing.
- [ ] Record launch approval, deployment SHA, time, rollback deployment, backup restore point and incident contact.

## Must be supplied or performed by the owner

1. Confirm the canonical custom domain and whether Vercel is the selected host.
2. Create the production Supabase project and provide its project ref through a secure setup workflow; do not paste service-role/database passwords into chat.
3. Grant the required Vercel, Supabase, DNS registrar, Paystack, Resend, OpenAI, Sentry/uptime, and Google Search Console access through their official account/team interfaces.
4. Approve the owner admin email, live plan prices, early-bird cap/availability, and the controlled real-payment/refund test.
5. Supply lawyer-reviewed legal documents, verified business contact/social details, property-owner permissions, real hotel data/photos, town content, blog posts and journal entries.
6. Select/confirm the Supabase backup tier and approve a scratch restore test.
7. Run/authorize live payment and refund only after checkout, webhook, refund-history behavior, and support procedures are confirmed.

## Evidence still outstanding

- No production project, deployment URL, domain verification, DNS/TLS, live Paystack plan code, live payment/refund reference, SMTP delivery, inbox placement, backup restore, uptime alert, OpenAI budget alert, Lighthouse report, production Playwright report, or Search Console submission has been observed in this workspace.
- WP17 already records that full npm install, lint/typecheck/build, full Vitest, live RLS test, Playwright and deployed CSP checks were not run at that stage. Those checks must pass in CI/non-production before launch. See `WP17-SECURITY-REPORT.md`.
