# Stage 7 — Provider billing management

## Scope

This stage improves the existing provider billing implementation. It does not introduce a new payment provider or change the approved commercial model.

## Provider billing workspace

- Shows a compact overview of property count, active/grace subscriptions, reusable-authorization auto-renewal and pending checkout counts.
- Reads public plan names, descriptions, active NGN prices and feature limits from `subscription_plans`, `plan_prices` and `plan_features`; the provider page no longer hardcodes plan price cards.
- Displays payment history with plan amount, unused-value credit, provider-paid processing fee, configured tax and total charged as separate values.
- Clarifies property subscription lifecycle states, period end and scheduled cancellation.
- Provides a clear action to reverse a scheduled cancellation without silently enabling auto-renewal.

## Billing lifecycle safeguards

- If Paystack checkout initialization fails after a payment record has been created, the payment is marked failed and a newly-created pending subscription is expired so it does not permanently block another checkout.
- Renewal opt-in remains owner-only and requires a reusable Paystack authorization.
- Cancellation is restricted to active/grace subscriptions with a future period end.
- Scheduled cancellation can be reversed before period end; this keeps auto-renewal off.
- Downgrades are restricted to active/grace subscriptions that are not already scheduled to end and must be requested before the current period ends.

## Commercial rules preserved

- Starter: free; 8 photos; external video links only.
- Professional: ₦6,000 monthly / ₦60,000 annually; 30 photos.
- Premium: ₦10,000 monthly / ₦100,000 annually; 60 photos.
- Enterprise: negotiated.
- One subscription per independently marketed property.
- Renewal is opt-in.
- Provider-paid processing fees and administrator-configured tax are disclosed separately.
- Paystack remains limited to platform subscriptions and promotional placements. No guest accommodation payments, bookings, provider payouts or commissions are added.
- Payment does not imply property verification or approve promotional placement.

## Database and release status

No new database migration is required for the Stage 7 code changes. The existing billing migrations remain subject to the project's prior review/application process. In particular, the runtime migration must not be assumed to be applied to production.

Do not configure live Paystack keys, apply migrations to production, or deploy billing changes without a separate release approval.

## Validation

- Changed TS/TSX files passed TypeScript compiler transpilation syntax checks.
- Full TypeScript typecheck, ESLint, Vitest and Next.js production build were not run successfully in this environment because dependencies were unavailable/incomplete and dependency installation did not complete.
- No live Paystack checkout, webhook, recurring charge, refund or Supabase database operation was exercised.
