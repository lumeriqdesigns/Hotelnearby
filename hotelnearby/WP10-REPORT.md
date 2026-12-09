# Hotelnearby WP10 — Paystack payments and billing

**Status:** implementation added; deployment, database migration, and live Paystack test-mode verification remain outstanding.

## Current Paystack documentation review (9 December 2026)

The implementation follows the current Paystack Subscriptions and Webhooks documentation. The differences from the original brief are:

1. **Webhook signing:** `x-paystack-signature` with the API secret key remains available while the API secret key is active, but Paystack now recommends the timestamped `Paystack-Signature` header with a separate `whsec_...` signing secret. The new header signs `timestamp + "." + raw body`, allows multiple `v1` signatures during key rotation, and has a 300-second timestamp window. WP10 prefers this current format and accepts the legacy header only when the new header is absent. Configure `PAYSTACK_WEBHOOK_SECRET`; optionally set `PAYSTACK_WEBHOOK_SECRET_PREVIOUS` during rotation. Do not delete the API secret key until the new header is arriving and verified.
2. **Plan code overrides amount:** when a plan code is included in transaction initialization, Paystack charges the plan amount instead of the supplied transaction amount. The server still supplies the amount, but WP10 independently checks the verified amount and plan code against the database plan before granting access.
3. **Scheduled plan changes are supported:** Paystack's create-subscription endpoint accepts `start_date` and an existing authorization. WP10 uses that to schedule upgrades, downgrades and early-bird conversion at the next billing boundary. The saved authorization must be reusable.
4. **Failed subscription charges are not retried:** the current subscription guide explicitly says Paystack does not retry a failed subscription charge. WP10 therefore marks the subscription `past_due`, sends an update-payment link, and relies on the provider to update the payment method or check out again.
5. **Monthly date rule:** subscriptions created on days 29–31 are billed on the 28th of later months. WP10 uses Paystack's `next_payment_date` / local `current_period_end` for scheduled changes, rather than assuming that adding one calendar year to `first_paid_at` is always the correct debit date.
6. **Payment channels:** Paystack's Subscriptions API currently supports cards and Direct Debit in Nigeria, not every Paystack one-time payment channel.
7. **Event sequence and delivery retries:** the initial subscription can produce both `subscription.create` and `charge.success`; renewals produce `invoice.create` before the payment date, then `charge.success` or `invoice.payment_failed`, followed by `invoice.update`. Cancellation produces `subscription.not_renew` and then `subscription.disable` on the next payment date. Paystack also retries webhook deliveries when it does not receive a successful HTTP response; WP10 persists the event before acknowledging it, then performs its own durable processing retries. WP10 handles the requested events and safely acknowledges other event names.

Official references:
- https://paystack.com/docs/payments/webhooks/
- https://paystack.com/docs/payments/subscriptions/
- https://paystack.com/docs/payments/test-payments/
- https://paystack.com/docs/v2/developer-tools/integration/webhooks

## Implemented

- `scripts/paystack-setup.mjs`: idempotently finds or creates Listed regular, Listed early-bird, Featured regular and Featured early-bird monthly plans from the live `plans` table, then saves the two plan codes on each row.
- `lib/paystack/client.ts`: server-only Paystack REST client, transaction verification and typed response data.
- `lib/paystack/webhook-signature.ts`: raw-byte signature verification, preferred timestamped signing-secret format, legacy fallback, constant-time comparisons and rotation support.
- `lib/paystack/process-webhooks.ts`: durable webhook event processing for `charge.success`, `subscription.create`, `invoice.payment_failed`, `subscription.not_renew` and `subscription.disable`. Successful charges are verified server-side. Amount, currency, plan code and checkout metadata must match before activation. Mismatches are recorded with `flagged_reason`, marked on the payment attempt, and do not activate the plan; the related Paystack subscription is disabled best-effort to prevent another incorrect renewal.
- `/api/webhooks/paystack`: verifies the signature against the raw body, inserts a unique dedupe key, returns 200 for duplicate deliveries, acknowledges valid events quickly, and processes them in `after()`. Pending/error rows are also retried by the WP9 email cron.
- `/provider/billing`: database-driven plan cards, early-bird eligibility, limits/features, cancel/reactivate, scheduled upgrade/downgrade, payment history and receipt details.
- `/provider/billing/callback`: server verifies the transaction, then a client poll waits for the webhook to activate the subscription. The callback never grants access itself.
- `/api/provider/billing/status`: authenticated status endpoint for callback polling.
- `lib/billing/transitions.ts`: scheduled plan changes and early-bird price conversion using reusable authorizations and Paystack `start_date`.
- Early-bird fallback: if the saved authorization is not reusable (or Paystack rejects the scheduled subscription), the discounted subscription is set not to renew and a one-click regular-price confirmation email is queued for the end of the paid period. The confirmation opens billing with a regular-price checkout action.
- `invoice.payment_failed` creates a failed payment-history row, marks the subscription `past_due`, calculates the five-day grace remaining, and requests Paystack's update-subscription link for the email and billing screen.
- Migration `20261202000013_paystack_billing.sql`: payment attempts, transition records, authorization fields, flagged payment fields, webhook processing state and atomic webhook claim function.
- Tests: Vitest for signature verification, amount/metadata/plan validation, webhook dedupe keys, period date clamping and subscription lifecycle decisions; Playwright billing flow coverage; a forged/duplicate webhook smoke script; a successful-payment replay script; a failed-invoice script; and a mismatch-checkout script for a disposable Paystack test provider.

## Commands and setup

1. Apply migrations 001–013 to the **non-production** Supabase database first.
2. Put test-mode values in `.env.local` (`PAYSTACK_SECRET_KEY=sk_test_...`, `PAYSTACK_WEBHOOK_SECRET=whsec_...`, Supabase URL/service-role key, and `NEXT_PUBLIC_SITE_URL`). Test and live Paystack credentials, plan codes and webhook signing secrets are separate; run the setup script against the matching environment/database.
3. Run `PAYSTACK_MODE=test npm run paystack:setup` locally with test keys. Live plan setup requires `PAYSTACK_MODE=live` and `--confirm-live`. The script never prints the secret key. Re-running it reuses matching plan names, interval and amounts.
4. Add `https://<your-domain>/api/webhooks/paystack` to the Paystack **test-mode** webhook configuration. Generate a webhook signing secret and configure `PAYSTACK_WEBHOOK_SECRET` in the matching Vercel environment.
5. Run `npm run paystack:webhook-smoke` against a reachable test URL. It checks forged-signature rejection, valid acknowledgement and duplicate delivery.
6. Complete a successful test-card checkout from a trial, then set `PAYSTACK_TEST_SUCCESS_REFERENCE` and optionally `PAYSTACK_TEST_TRIAL_SUBSCRIPTION_ID`; run `npm run paystack:replay-success-test` to verify activation, in-place trial conversion and no state change on a duplicate delivery.
7. For an active test subscription, set `PAYSTACK_TEST_FAILED_SUBSCRIPTION_CODE`; run `npm run paystack:failed-invoice-test` to simulate `invoice.payment_failed`, verify `past_due`, a failed payment row and a queued update-payment email.
8. Run `npm run paystack:mismatch-test` with a disposable provider ID. It initializes a transaction on the wrong Paystack plan while storing the selected plan as the expected plan; completing it with a test card should create a flagged payment and must not activate the selected plan.
9. Set `E2E_PAYSTACK_RUN=true`, `E2E_PROVIDER_EMAIL`, `E2E_PROVIDER_PASSWORD`, optional `PAYSTACK_TEST_SUCCESS_REFERENCE` / `PAYSTACK_TEST_FAILED_REFERENCE`, and separate `E2E_CANCEL_PROVIDER_EMAIL/PASSWORD` and `E2E_CHANGE_PROVIDER_EMAIL/PASSWORD` test accounts before running `npm run test:e2e -- e2e/paystack-billing.spec.ts`.

### Official test cards

- Successful, reusable card: `4084 0840 8408 4081`, any future expiry, CVV `408`.
- Declined card: `4084 0800 0000 5408`, any future expiry, CVV `001`.
- PIN + OTP card: `5060 6666 6666 6666 666`, CVV `123`, PIN `1234`, OTP `123456`.

Use test-mode keys only. The test card reference and expiry examples are documented by Paystack; do not use test cards in live mode.

## Validation performed in this workspace

- 202 TypeScript/TSX files syntax-transpiled: zero syntax diagnostics.
- Local `@/` and relative imports: zero unresolved imports.
- `scripts/paystack-setup.mjs` and `scripts/paystack-webhook-smoke.mjs`: Node syntax checks passed.
- `package.json` and `vercel.json`: JSON parse passed.
- Full `tsc --noEmit` could not be considered a valid project typecheck because the workspace has no installed project dependencies or Next/React/Supabase type declarations. The resulting diagnostics are dominated by missing modules and types. No production build, Vitest run, Playwright run, live database migration, or Paystack test-card/webhook delivery was executed in this workspace.

## Outstanding before production

- Apply migration 013 and verify RLS/service-role behavior in staging.
- Configure and verify both test and live webhook signing secrets. Keep `PAYSTACK_SECRET_KEY` until Paystack is sending the new `Paystack-Signature` header reliably.
- Run the Paystack test-card and webhook scenarios end-to-end, including `invoice.payment_failed`, duplicate delivery, cancellation, upgrade/downgrade and trial-to-paid conversion. The scripts and Playwright tests are authored but have not been executed against your Paystack account.
- Confirm Resend delivery and the update-payment link with a real test subscription.
- WP12 admin dashboard should add a restricted view of recent `webhook_events`, `payments.flagged_reason`, and email outbox failures; no admin outbox/payment screen is included in WP10.
