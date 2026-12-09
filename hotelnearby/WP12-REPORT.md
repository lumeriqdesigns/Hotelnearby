# Hotelnearby WP12 — Admin area report

## Implemented

- Calm admin workspace layout and navigation for `/admin`.
- Server-side `requireAdmin()` guard checks the authenticated user and active admin profile. The admin layout and every page call it; every server action calls it independently; CSV route handlers call it too. Middleware remains in place as an early redirect. Admin reads and writes use the signed-in Supabase client so the existing admin RLS policies are enforced in addition to the server role check.
- Overview metrics: new providers in the last seven days, pending listings, enquiries in the current UTC week, active and trialing subscriptions, successful payment revenue for the current and previous UTC calendar months, and failed outbox emails. Needs-attention rows include pending listings whose latest update was over 48 hours ago, past-due subscriptions and a spam-spike signal.
- Provider search/filter table, detail page, business/profile, listings, subscription history, recent payments and enquiry count. Verification and suspend/reactivate controls update `providers.is_verified` and `profiles.status` respectively. CSV export is available.
- Listing review queue with status/town filters, oldest-first ordering by the listing’s latest update (so resubmissions restart the review-age clock), visitor-style listing preview, photos, checklist, duplicate-title check, AI quality-flags placeholder, full editable listing fields, approve and reject actions. Reject requires a reason. Both decisions queue the corresponding provider email.
- Read-only enquiries table with filters and mark-spam action; contact message inbox with mark-handled/reopen action.
- Plans editor covers names, taglines, naira input converted to integer kobo, limits, AI quota, features, Paystack plan codes, active state, featured/analytics flags, priority rank and sort order. Price-change warning explains that existing Paystack subscriptions are not repriced.
- Locations manager supports add/edit/deactivate, cover image upload to `post-covers`, state, coordinates and sort order. Public town lists continue to read from the locations table.
- Settings editor uses Zod validation and writes `early_bird`, `site_contact` and `social_links` into `app_settings`; displays early-bird subscription count.
- Legal Markdown editor and version history. Publishing uses one PostgreSQL RPC transaction to set the old current version false and insert the new current version. Public `/terms` and `/privacy` already render the current legal_documents row. Automatic provider re-acceptance was not enabled (optional requirement).
- Email outbox log with failed-email retry action. Payments list/filter/detail and CSV export.

## Database migration

Added `supabase/migrations/20261202000015_admin_legal_publish.sql`:

1. `admin_publish_legal_document(...)` performs version switch + insert atomically in one transaction and checks `public.is_admin()`.
2. `admin_revenue_kobo(p_from, p_to)` returns successful payment revenue for a range and checks `public.is_admin()`.
3. Adds a narrowly scoped admin update RLS policy and `UPDATE` grant for `email_outbox`, allowing failed rows to be requeued using the authenticated admin session rather than a service-role bypass.

Updated the generated database type snapshot for both functions.

## Internal provider notes — deliberately not added

The provider detail page explains that internal notes are not enabled. No `admin_notes` table or migration was created. The request explicitly asked to be told before adding that table, so this feature is held for owner approval.

## Validation

- 227 TypeScript/TSX files transpiled with zero syntax diagnostics.
- Full `tsc --noEmit` was attempted, but the workspace has no installed dependencies; the resulting diagnostics are dominated by missing Next.js, React, Supabase and Zod packages/types. Therefore no dependency-backed typecheck or Next.js production build can be claimed.
- Playwright admin-area smoke coverage was added and is gated by `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD`; it has not been run against a configured staging project.
- Migration has not been applied to Supabase in this workspace.

## Staging steps

1. Apply migration 015 after migration 014.
2. Confirm the first admin profile has `role='admin'` and `status='active'`.
3. Install dependencies, run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, then run `npm run test:e2e -- e2e/admin-area.spec.ts` with `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` set to a non-production admin account.
4. Verify storage upload permissions for `post-covers`, provider approval/rejection emails, email retry via cron, revenue totals against Paystack records, and legal version history.
5. Decide whether to approve a dedicated `admin_notes` table before implementing internal notes.
