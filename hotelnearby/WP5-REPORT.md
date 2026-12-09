# WP5 — Provider dashboard shell, onboarding and free trial

## Implemented

- Responsive provider workspace shell: desktop sidebar, mobile bottom tab bar, sticky top bar, shared `UserMenu`, unread enquiry badge, and `ai_quota_remaining` chip.
- Active-provider and role checks in the provider root layout. Workspace routes are grouped behind a provider-row gate; users without a `providers` row are redirected to `/provider/onboarding`. Onboarding itself remains accessible before the row exists.
- Three-step onboarding with signup metadata prefill, business details, Nigerian phone normalization to E.164, active launch-town selection, optional logo upload, and a Zod-validated server action.
- Client-side logo resizing to WebP under 100 KB and upload to `provider-logos/<user id>/<file>`.
- Editable business profile using the same form. `Verified` appears only when `providers.is_verified` is true; the provider form never submits or changes that field.
- Forward-only migration `20261202000010_provider_onboarding.sql`: adds `providers.location_id`, adjusts the logo upload policy so onboarding can upload before a trial, and adds a database-side limit of three trial-start attempts per user per hour. Migrations 001–009 remain unchanged.
- Plan banner states: no subscription, trialing, active, past due, cancelled with remaining paid access, and expired. Listed and Featured trial choices call `start_free_trial`; known errors receive friendly messages. If the trial has already been used, the cards switch to paid-plan links. Checkout remains deferred to WP10.
- Overview metrics: live listings, listings awaiting review, new enquiries in the last seven days, plan status; data-backed getting-started checklist; loading skeletons and empty states.
- Placeholder Listings, Enquiries, Analytics and Billing routes so all provider navigation targets resolve.
- Added unit tests for provider profile validation and subscription access windows.

## Security and data handling

- Provider profile saves require an authenticated, active provider and server-side Zod validation. Town IDs are checked against active locations. Phone numbers are normalized with `lib/phone.ts`; `profiles.phone` is synchronized because `start_free_trial()` checks it.
- The provider row is inserted/updated under the user's own RLS policy. The existing database trigger forces `is_verified=false` on provider inserts and preserves the old value on provider updates; the provider action never writes it.
- Logo path validation requires the current user's folder and a one-level `.webp` filename. Migration 010 changes only the provider-logo upload policy; listing-image plan and quota policies from migration 009 remain in place.
- Trial start validates the provider profile and calls the authenticated `start_free_trial()` RPC. Migration 010 applies the rate limit inside the SECURITY DEFINER RPC, so direct RPC calls cannot bypass the three-per-hour user limit.
- Profile updates use the salted IP hash and `user:<uuid>` limiter keys. Raw IP addresses and user agents are not stored.
- Analytics UI now uses the same subscription access windows as the database: active, unexpired trial, paid cancelled access, and the five-day past-due grace period. It does not show the analytics view after access expires.

## Verification

| Check | Result | Detail |
|---|---|---|
| TypeScript/TSX syntax transpilation | PASS | 130 `.ts`/`.tsx` files parsed with zero syntax diagnostics |
| Subscription access helper smoke test | PASS | Trial, active, past-due grace, cancelled-paid, expired and missing cases |
| Package manifest JSON | PASS | `package.json` parses |
| Shell scripts | PASS | `sh -n` passed for DB safety scripts |
| Migration static checks | PASS | Dollar-quote delimiters balanced; migration 010 is forward-only |
| Dependency install | BLOCKED | `npm install --no-audit --no-fund` exceeded the 120-second limit; no `node_modules` produced |
| Vitest unit suite | NOT RUN | Vitest dependency unavailable |
| Typecheck, lint, production build | NOT RUN | Project dependencies unavailable |
| Playwright/manual browser testing | NOT RUN | No installed Playwright browser/dependencies or configured test Supabase environment |
| Migration 010 application | NOT RUN | No linked non-production Supabase project/CLI credentials in this workspace |
| Live logo upload and profile save | NOT RUN | Requires a configured non-production Supabase project |
| Free-trial RPC and each subscription banner state | NOT RUN | Requires migrations 001–010 and disposable seeded test data |

A reusable pure helper `lib/billing/access.ts` is tested in `lib/billing/access.test.ts`. The analytics page and shell use it to avoid inconsistent access decisions.

## Follow-up required

1. Install dependencies in a normal development environment.
2. Apply migrations 001–010 in order to a disposable non-production Supabase project.
3. Regenerate `lib/supabase/database.types.ts` with `npm run db:types` against that project.
4. Configure a confirmed provider Auth user with no `providers` row and exercise onboarding, optional WebP upload, profile editing, and the onboarding gate.
5. Start Listed and Featured trials separately with disposable users; verify duplicate-trial, phone, terms, inactive-account and rate-limit errors.
6. Seed each subscription state and verify PlanBanner, analytics gating and public listing visibility.
7. Complete browser checks at 375px, 768px and 1280px.

## Scope boundary

Listings CRUD and photo management remain WP6. Billing checkout, payment updates, cancellation and payment history remain WP10. The `/provider/billing` route is a deliberate placeholder. Enquiry read/mark-read workflow is represented by the shell and placeholder route; full inbox interactions remain a later feature phase.
