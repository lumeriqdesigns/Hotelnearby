# Paystack production configuration

Hotelnearby collects **provider subscription and promotion payments only**. It does **not** take guest accommodation payments.

## Before switching to live

- [ ] Staging checkout, verify, webhook, renew, cancel, and refund paths signed off in **test** mode
- [ ] Written approval to enable live keys
- [ ] `PAYSTACK_MODE=live` only in Vercel **Production**
- [ ] Secret key never appears in client bundles or `NEXT_PUBLIC_*` variables

## Keys

| Key | Where |
|-----|--------|
| Public `pk_live_...` | `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` |
| Secret `sk_live_...` | `PAYSTACK_SECRET_KEY` (server only) |
| Webhook secret | `PAYSTACK_WEBHOOK_SECRET` when issued |

The server rejects mismatched mode/key prefixes (test key with live mode and vice versa).

## Webhook

1. In Paystack Dashboard → Settings → API & Webhooks, add:
   - URL: `https://<production-domain>/api/webhooks/paystack`
2. Subscribe at least to charge/subscription success and failure events used by the app.
3. Confirm signature verification path in `src/app/api/webhooks/paystack/route.ts`.
4. Confirm `webhook_events` dedupe prevents double application.

## Checkout & verification

- Initialise transactions only on the server (`/api/billing/checkout` and related routes).
- Verify amounts server-side before marking payments succeeded.
- Cron renewals use saved authorisations and still require verification/webhook confirmation.

## Monitoring

- Watch Paystack dashboard for failed charges.
- Watch application logs for webhook `401` (signature) and processing failures.
- Alert when `webhook_events.processing_status = 'failed'` accumulates.
