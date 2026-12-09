# Hotelnearby WP18 — Deployment and launch preparation report

## Outcome

WP18 repository preparation is complete, but production is **not deployed**. This workspace has no connected production Vercel, Supabase, DNS, Paystack, Resend, OpenAI billing, Sentry/uptime, or Google Search Console accounts, and no production domain or credentials were provided. No live database was migrated, no DNS record was changed, no live payment was charged/refunded, and no production content was fabricated.

The detailed operational instructions are in `docs/RUNBOOK.md`; the owner-facing item-by-item status is in `docs/PRODUCTION-LAUNCH-CHECKLIST.md`.

## Code and documentation added

1. `docs/RUNBOOK.md`
   - Production environment separation and Vercel deployment.
   - Guarded migration procedure.
   - Supabase Auth, custom SMTP, first admin, Paystack, cron, backup/restore, monitoring, key rotation, rollback, webhook failure and provider-outage procedures.
   - Content publication and SEO/Search Console checklist.
2. `docs/PRODUCTION-LAUNCH-CHECKLIST.md`
   - Explicit `[x]` repository-preparation items and `[ ]` external production tasks.
   - Required owner actions and outstanding evidence.
3. `scripts/assert-production-db-target.mjs` and `scripts/db-push-production.sh`
   - Separate production migration command, requiring declared and linked project refs to match exactly and a typed confirmation phrase.
   - Existing non-production migration guard remains in place for the ordinary DB push.
4. Paystack setup safety
   - `scripts/paystack-setup.mjs` now requires `PAYSTACK_MODE=test|live`.
   - Test mode rejects `sk_live_` keys. Live mode requires `sk_live_`, `--confirm-live`, HTTPS `NEXT_PUBLIC_SITE_URL`, and the API project ref to match `SUPABASE_PRODUCTION_PROJECT_REF`.
5. Refund lifecycle support
   - Migration `20261209000020_wp18_paystack_refunds.sql` adds refund status, amount, refund reference and timestamp fields.
   - Webhook processor handles Paystack `refund.pending`, `refund.processing`, `refund.needs-attention`, `refund.failed`, and `refund.processed` events.
   - Earlier/delayed lifecycle events cannot regress a later refund status.
   - Provider billing history, admin payment list/detail, CSV export and net revenue calculation include processed refund data.
   - This release stores one refund lifecycle per payment row; multiple separate partial refunds against one original payment are not represented as a multi-refund ledger and require manual reconciliation.
6. `README.md`, `.env.example`, and `WP10-REPORT.md` updated with the new guarded setup instructions.

## Validation performed in this workspace

- `node --check` passed for the Paystack setup and production DB guard scripts.
- `package.json` parsed successfully.
- Production DB guard accepted a matching linked/project ref sample and rejected a mismatched project ref sample.
- Paystack setup guard rejected a live key when mode was set to test.
- TypeScript transpilation syntax check passed for eight changed TS/TSX files with zero syntax diagnostics.
- `scripts/security-static-audit.mjs` passed after WP18 changes (317 source files inspected).

## Not run / not verified

- Dependencies are not installed in this workspace (`node_modules` absent); full ESLint, TypeScript semantic check, Vitest, Next production build, and Playwright were not run.
- No production or staging Supabase project was accessible; migration 020 and all prior migrations have not been applied to a live project; RLS audit not run against production.
- No Vercel project, custom domain, DNS/TLS, environment variables, cron execution, or deployed CSP/browser behavior verified.
- No live Paystack plan setup, webhook delivery, real charge/refund, or production billing reconciliation performed.
- No Resend domain verification, SPF/DKIM/DMARC, SMTP setup, template delivery, inbox/spam placement, or Supabase Auth email tests performed.
- No backup plan enabled or scratch restore performed; no uptime/error alerts or OpenAI budget alerts configured.
- No real hotels/photos/owner permissions, town/blog/journal content, lawyer-reviewed legal copy, contact/social data, or approved early-bird settings supplied/published.
- No production Lighthouse/Playwright run or Search Console sitemap submission performed.

## Production launch gate

Do not announce launch until all `[ ]` items in `docs/PRODUCTION-LAUNCH-CHECKLIST.md` are complete and evidenced. The most important blockers are production project/domain/account access, applying migrations including WP18 refund support, setting production-only secrets, email verification, live Paystack reconciliation, a scratch restore, real permitted content, lawyer-reviewed policies, and production QA.
