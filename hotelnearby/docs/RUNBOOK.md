# Hotelnearby production runbook

This runbook applies to the Hotelnearby Next.js application in this repository. Production and all test/staging systems must use separate Supabase projects, Paystack environments, credentials, and email recipients. Never point destructive tests or staging credentials at production.

## 1. Environments and secrets

Maintain three clearly named environments where practical: local, non-production/staging, and production. Keep a separate Supabase project for production and a separate project for staging/CI. Never copy production customer data into CI fixtures.

Production Vercel environment variables (Production scope only):

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical public HTTPS origin, no trailing slash |
| `NEXT_PUBLIC_SUPABASE_URL` | Production Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Production service-role key; server-only |
| `IP_HASH_SALT` | Random secret, at least 32 characters; unique per environment |
| `PAYSTACK_SECRET_KEY` | Production `sk_live_…` key only |
| `PAYSTACK_WEBHOOK_SECRET` | Current production webhook signing secret |
| `PAYSTACK_WEBHOOK_SECRET_PREVIOUS` | Optional temporary old secret during rotation; remove after overlap |
| `RESEND_API_KEY` | Production Resend API key |
| `EMAIL_FROM` | Verified sender, e.g. `Hotelnearby <notifications@your-domain>` |
| `CRON_SECRET` | Long random bearer secret used by Vercel Cron |
| `OPENAI_API_KEY` | Server-only OpenAI key, if AI features are enabled |
| `OPENAI_MODEL` | Approved model identifier for the deployed OpenAI account |
| `AI_MONTHLY_BUDGET_CAP` | Application-level monthly spend guard in USD |
| `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` | Optional Sentry project DSNs; configure only if monitoring is enabled |

Do not set `SUPABASE_TEST_*`, E2E fixture credentials, test Paystack keys, or `E2E_TEST_MODE` in Vercel Production. Never prefix a secret with `NEXT_PUBLIC_`. Store values in Vercel's encrypted environment-variable settings, not Git, build logs, tickets, or this document.

## 2. Deploy

1. Review the release diff and confirm CI quality, unit tests, static security audit, production build, client-secret scan, disposable-DB suite, and non-production Playwright suite have passed. The latter two are gated and require dedicated non-production secrets.
2. Confirm Vercel is linked to the intended repository and production branch. Configure the variables above for Production; preview deployments must use non-production Supabase and Paystack credentials.
3. Set `NEXT_PUBLIC_SITE_URL` to the final canonical `https://` origin. Add the custom domain in Vercel and apply the exact DNS records Vercel displays. Wait for domain verification and HTTPS certificate issuance before switching traffic.
4. Set Supabase Auth Site URL and redirect allowlist to the production origin and exact callback/reset paths used by the app. Do not use wildcard production redirects.
5. Apply migrations only after the production project ref has been independently checked. From the release checkout, link the CLI to the production project, export `SUPABASE_PROJECT_REF` and `SUPABASE_PRODUCTION_PROJECT_REF` to that exact ref, then run `npm run db:push:production`. The script checks the linked ref and requires typing `APPLY HOTELNEARBY PRODUCTION MIGRATIONS`. The ordinary `npm run db:push` remains guarded against production.
6. Deploy to Vercel. Verify the deployment's commit SHA, production domain, HTTPS, environment scope, and health pages. Keep the previous known-good deployment available for rollback.
7. `vercel.json` schedules `/api/cron/emails` at 06:10 UTC daily and `/api/cron/daily` at 06:20 UTC daily. Both require `Authorization: Bearer $CRON_SECRET`. These daily schedules are compatible with Vercel Hobby. On Vercel Pro, an optional ten-minute email/outbox sweep is `*/10 * * * *`; do not change this without checking plan limits and duplicate-job behavior.

## 3. Supabase Auth and initial administrator

1. In the production Supabase project, enable Email provider with email/password. Disable every non-email provider (OAuth, phone, anonymous, etc.) unless a separately approved feature needs it. Keep email/password sign-up enabled because property providers register through the site.
2. Enable email confirmations. Configure the production Site URL and exact redirect URLs for `/auth/callback`, confirmation, recovery, and password reset flows as implemented by the current app. Use HTTPS only.
3. Configure custom SMTP in Supabase using the verified Resend SMTP credentials and sender identity. Set the sender name/address to the branded domain. Keep Resend API credentials server-side for application outbox mail.
4. Create the owner account in Supabase Authentication using the intended owner email. Complete confirmation before granting privileges. The profile trigger should create the corresponding profile row.
5. In the SQL editor, verify the profile exists and then grant the admin role. Replace the email literal with the confirmed owner email:

   ```sql
   select id, email, role, status
   from public.profiles
   where lower(email) = lower('OWNER@YOUR-DOMAIN');

   update public.profiles
   set role = 'admin', status = 'active'
   where lower(email) = lower('OWNER@YOUR-DOMAIN');
   ```

6. Verify `/admin` works only for this account. Do not make the role editable from the public app. Keep a second, separately controlled owner recovery path documented offline.

## 4. Paystack live setup and webhook

1. Finish Paystack business verification and enable live payments in the Paystack dashboard. Configure the production webhook URL as `https://YOUR-PRODUCTION-DOMAIN/api/webhooks/paystack` (no trailing slash). Use the current Paystack dashboard signing secret as `PAYSTACK_WEBHOOK_SECRET`.
2. Confirm Vercel Production contains `sk_live_…` only; Preview and Development contain `sk_test_…` only. Do not share keys between environments.
3. Run the plan setup from a trusted release workstation using a production-only env file that is not committed:

   ```sh
   PAYSTACK_MODE=live \
   SUPABASE_PRODUCTION_PROJECT_REF=yourproductionref \
   NEXT_PUBLIC_SUPABASE_URL=https://yourproductionref.supabase.co \
   NEXT_PUBLIC_SITE_URL=https://your-production-domain \
   PAYSTACK_SECRET_KEY=sk_live_REDACTED \
   SUPABASE_SERVICE_ROLE_KEY=REDACTED \
   npm run paystack:setup -- --confirm-live
   ```

   Prefer loading these values from a protected local secret manager rather than typing secrets into shell history. The script refuses ambiguous mode, a test key in live mode, a non-HTTPS site, a mismatched Supabase project ref, or a live run without `--confirm-live`. It creates/reuses the four active plan records and writes returned live plan codes to the production `plans` rows. Never print or commit the real values.
4. Verify the four plan codes in the production admin plan settings/database and compare amounts/currency/interval to the approved pricing. The seeded values are Listed ₦5,000 regular / ₦4,000 early bird and Featured ₦12,500 regular / ₦10,000 early bird per month; confirm these are still the approved prices before setup.
5. Only after the site is stable, run one explicitly approved real transaction for the smallest plan using a dedicated owner-controlled test subscription. Record the Paystack reference, verify the successful charge and subscription/payment rows in production, then refund from the Paystack dashboard. Confirm the refund event/history is represented correctly according to the configured Paystack event handling and reconcile the provider subscription state. Do not use a customer account or a customer's card. WP18 now persists the latest refund status, amount, refund reference and processed timestamp on the payment row and displays refund status in provider and admin billing history. This release tracks one refund lifecycle per payment row; multiple separate partial refunds against the same original payment need manual reconciliation and are not represented as a multi-refund ledger. Verify the supported single full-refund path against the live Paystack webhook before treating the real refund test as complete.
6. Confirm webhook delivery returns 2xx, the event is deduplicated, signature verification succeeds, pending events are retried by `/api/cron/emails`, refund lifecycle events (`refund.pending`, `refund.processing`, `refund.needs-attention`, `refund.failed`, `refund.processed`) update the matching payment history row without allowing an older event to regress a later state, and the webhook payload is redacted after terminal processing. Never disable signature verification to get a webhook through.

## 5. Email and DNS

1. Verify the sending domain in Resend. Publish the exact SPF and DKIM records Resend provides; do not create multiple SPF records. Publish a DMARC TXT record at `_dmarc` beginning with a monitoring policy such as `p=none`, review aggregate reports, then move to the chosen enforcement policy after legitimate senders are confirmed.
2. Configure Supabase custom SMTP using the Resend SMTP host, port, username, password/API key and verified sender details from the current Resend/Supabase dashboards. Use the exact current provider instructions rather than copying stale values from this runbook.
3. Test every app template: provider welcome, confirmation/re-confirmation, password reset, enquiry notification, trial ending, subscription/early-bird reminders, payment success/failure, and any admin notification enabled in production. Test Supabase Auth confirmation and recovery separately from Resend outbox templates.
4. Verify sender, reply-to, branding, links, mobile rendering, unsubscribe/required compliance text where applicable, and delivery events. Check inbox and spam placement with multiple mailbox providers. A successful API response alone does not prove inbox placement.

## 6. Backups, restore, monitoring and AI spend

1. Enable the Supabase backup/PITR option available on the production plan. Confirm retention, frequency, encryption/access controls, and restore-point coverage in the dashboard; document the actual plan and retention here after setup.
2. Before launch, restore a production backup to a new scratch Supabase project, never over production. Verify schema/migrations, auth-related references, storage objects (if included in the backup product), row counts for critical tables, and application connectivity using scratch-only credentials. Record the restore point, elapsed time, validation, and cleanup. A database backup may not include Storage objects or external provider state; verify those separately.
3. Enable Vercel deployment/runtime alerts and Sentry error alerts if Sentry is configured. Add external uptime checks for the canonical homepage, `/accommodations`, `/pricing`, `/api/health` only if a safe health route exists, and the webhook/cron failure signals. Alert on 5xx spikes, failed cron runs, webhook backlog, email delivery failures, and database availability.
4. Configure an OpenAI platform budget/usage alert for the production project/organization. Keep `AI_MONTHLY_BUDGET_CAP` as the application's own guard; it is not a substitute for the provider's billing alert or a hard account-wide spend limit.
5. Ensure alerts route to a monitored owner mailbox/channel and test each notification.

## 7. Content and data publication

1. Obtain written permission from each property owner before publishing a listing, contact details, rates, or photos. Keep a record of consent and photo usage rights.
2. Enter 10–20 real, verified hotels across Ilorin, Offa, and Omu-Aran. Verify location, phone/WhatsApp, amenities, price ranges, room availability wording, cover/gallery rights, and provider ownership. Do not seed fictional listings or stock images as real properties.
3. Publish and verify the three town pages, three original blog posts, and three journal entries. Ensure titles, slugs, metadata, cover-image alt text, and internal links are correct.
4. Replace all placeholder legal content with lawyer-reviewed Privacy Policy, Terms, and any required provider/payment notices. Confirm the OpenAI processing disclosure is accurate before enabling AI features.
5. Set contact information, social URLs, early-bird open/closed status, cap, and approved plan prices in admin settings. Test the public footer/contact links and pricing calculations.

## 8. Pre-launch and post-launch checks

1. Run the complete Playwright suite against a production-like environment first, then run the explicitly approved smoke suite against production using non-destructive accounts. Never run destructive DB tests against production.
2. Run Lighthouse on mobile and desktop for the homepage, town pages, accommodation listing, listing detail, pricing, blog, and contact pages. Record performance/accessibility/SEO/best-practices scores and fix critical regressions.
3. Test every email link and action end-to-end: confirmation, password reset, provider welcome, enquiry, trial/payment reminders. Confirm all links use the production HTTPS domain.
4. Confirm `/admin-login`, `/admin/login`, `/login/admin`, `/signin`, and `/administrator` redirect to `/login`; verify signed-out users and provider-role users cannot reach `/admin`, and admin pages/actions enforce `requireAdmin()` server-side.
5. Verify `/robots.txt` allows public content and disallows private routes; verify `/sitemap.xml` returns 200, contains canonical production URLs and only published/approved/accessible records, and has no staging/localhost URLs. Submit the sitemap in Google Search Console for the verified domain property and monitor indexing/errors.
6. Check DNS, TLS, canonical redirects, 404/500 pages, mobile navigation, form validation, database writes, cron execution, email delivery, webhook processing, and logs after launch. Keep a timestamped launch record.

## 9. Roll back

1. If a code deployment causes an outage, use Vercel Deployments to promote the last known-good deployment. Do not assume this rolls back database migrations or external provider changes.
2. If the issue is a bad environment variable, restore the last known-good value in the correct Vercel environment and redeploy/restart as required. Rotate compromised values rather than restoring them.
3. If a migration caused the issue, stop writes if necessary and assess a forward-fix first. Do not blindly reverse migrations or restore over production. Use a tested scratch restore and a reviewed recovery plan; database restore can lose writes after the restore point.
4. For a bad content release, unpublish/correct the affected records in admin. For payment issues, disable new checkout through an approved operational control and reconcile all references in Paystack before changing subscription rows.
5. Communicate incident scope, start time, affected users, data/payment implications, mitigation, and next update to the owner/stakeholders.

## 10. Rotate keys and secrets

1. Generate a new secret in the issuing provider (Supabase, Paystack, Resend, OpenAI, Sentry or Vercel). Never send a secret in chat or commit it.
2. Where supported, configure both old and new verification secrets during a short overlap. For Paystack, put the new signing secret in `PAYSTACK_WEBHOOK_SECRET`, temporarily put the old one in `PAYSTACK_WEBHOOK_SECRET_PREVIOUS`, update Vercel Production, redeploy, verify webhook delivery, then remove the previous secret and redeploy.
3. For Supabase service-role/anon keys, follow Supabase's key rotation procedure and update every environment that uses that project. Confirm the app and server jobs before revoking the old key. Rotate the database password separately if exposed.
4. For Resend, SMTP, OpenAI and `CRON_SECRET`, update the provider and Vercel Production variable, redeploy, test the affected workflow, then revoke the old credential. `IP_HASH_SALT` rotation changes the hash namespace for rate-limit keys; schedule it deliberately and monitor for the expected reset.
5. If a secret leaked, revoke it immediately, review provider audit logs and application logs, assess unauthorized use, and document the incident.

## 11. Grant or remove admin

Only a trusted owner with production Supabase SQL access can change admin roles. First create/confirm the user's Auth account. Grant with a narrowly scoped update:

```sql
update public.profiles
set role = 'admin', status = 'active'
where lower(email) = lower('PERSON@YOUR-DOMAIN');
```

Remove admin access without deleting the account:

```sql
update public.profiles
set role = 'provider', status = 'active'
where lower(email) = lower('PERSON@YOUR-DOMAIN');
```

If the person should lose all access, also suspend the profile and disable/delete the Auth user using the Supabase dashboard after confirming ownership and retention requirements. Verify access is denied immediately. Record who approved the change, who performed it, and when. Never grant admin through client-side code or a public API.

## 12. Failed webhook or provider outage

### Failed Paystack webhook

1. Check Paystack's webhook delivery log, the Vercel function log, response code, deployment, and signing-secret version. Confirm the configured endpoint is the production `/api/webhooks/paystack` URL.
2. Check the `webhook_events` row by Paystack reference/dedupe key. If pending, the cron email sweep retries pending webhook processing. Confirm `/api/cron/emails` is running and `CRON_SECRET` matches.
3. For a signature failure, verify the correct live signing secret and raw-body handling. Do not bypass HMAC validation. For a duplicate, verify the original row and payment/subscription state before taking action.
4. If processing is terminally failed, inspect the sanitized event metadata and Paystack transaction in the dashboard. Correct the root cause, then replay/reconcile using an approved idempotent process. Never manually mark a payment successful based only on a browser redirect or customer screenshot.
5. Reconcile Paystack transaction, subscription, `payments`, `subscriptions`, and provider access. Record the incident and notify affected provider(s).

### OpenAI unavailable or over budget

1. Confirm provider status, key validity, model availability, rate limits, and application spend guard. Do not raise the budget cap automatically.
2. Keep core browsing, enquiries, provider management, and billing available. Disable or degrade AI-assisted listing/chat features through the approved feature control; never block core service on AI availability.
3. Restore service after provider health and budget approval. Review usage, errors, and costs before increasing limits.

### Paystack unavailable

1. Keep existing public listings and non-payment features available. Pause new checkout/plan changes if the provider cannot reliably create or verify transactions.
2. Do not treat a redirect/callback as proof of payment. Continue relying on server verification and signed webhooks; preserve pending references for reconciliation.
3. After Paystack recovers, reconcile pending transactions in the dashboard and replay/reconcile idempotently. Notify affected providers and document any billing-period adjustments.

## 13. Operational contacts and restore record

Complete this table outside source control or in an access-controlled operations vault:

| Item | Production value / owner |
| --- | --- |
| Canonical domain and DNS owner | To be recorded |
| Vercel project/team owner | To be recorded |
| Supabase production project ref | To be recorded securely |
| Supabase backup plan, retention, last restore test | To be recorded |
| Paystack merchant/admin owner | To be recorded |
| Resend domain and sender owner | To be recorded |
| Sentry/uptime alert destination | To be recorded |
| Incident escalation contact | To be recorded |
| Last successful scratch restore (date, RPO/RTO) | Not yet tested |
