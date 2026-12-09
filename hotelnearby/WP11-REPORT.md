# Hotelnearby WP11 — Provider enquiries and analytics

**Status:** implementation added; migration, dependency-backed build, browser and non-production database verification remain outstanding.

## Provider enquiries

- `/provider/enquiries` is now a provider-scoped inbox with All, New, Contacted, Closed and Spam tabs; status counts; name/message search; listing filter; unread emphasis; and newest-first ordering.
- Selecting a message opens its detail panel and sets `read_at` through a server action. The provider sidebar's existing unread-count query therefore updates after the page revalidates.
- The detail panel shows visitor name, phone, email, message, requested check-in/check-out, guest count, associated listing, status and received timestamp.
- Contact actions include `tel:`, `mailto:` and a WhatsApp deep link with a pre-filled acknowledgement. Nigerian local mobile numbers beginning with `0` are normalized to the `234` country prefix for WhatsApp.
- Status actions are limited to `contacted`, `closed` and `spam`. The server action verifies an active provider account and updates only the `status` column. The read action updates only `read_at`. Both updates are scoped by the authenticated provider ID and remain subject to the existing RLS policy and database update guard.
- Empty inbox/detail state explains that guest enquiries arrive from live accommodation listings and links to `/provider/listings` to improve listing content.
- A non-functional “Draft a reply with AI” placeholder is reserved for WP14; no AI request is made in WP11.

## Featured analytics

- `/provider/analytics` checks the current subscription and `plans.has_analytics` before calling the analytics RPC. Listed providers see a locked Featured preview and a link to `/provider/billing`; no illustrative numbers are shown.
- Featured analytics call `provider_event_counts(p_days)` for 7, 30 and 90 days. The selected period drives the headline metrics, per-listing table and lightweight inline SVG horizontal bar chart.
- Per-listing metrics include views, call taps, WhatsApp taps, shares and enquiries. Enquiries are counted from the provider's `enquiries` rows, not from the listing event table. Conversion is calculated as enquiries per 100 views; zero views produce 0.0% rather than a division error.
- No chart library or package dependency was added.
- The requested note is displayed below the headline numbers: views are counted once per visitor per day and exclude the provider's own signed-in visits and admin visits.

## Daily view counting correction

The existing event endpoint already generated a daily-rotating visitor hash and skipped authenticated provider/admin visits, but it did not enforce one view per visitor per listing per day. Migration `20261202000014_dedupe_daily_listing_views.sql` removes duplicate historical view rows, adds a partial unique index for view events, and adds the service-role-only `record_listing_view` function. The event endpoint now uses this function for views; call, WhatsApp and share events continue to be inserted as individual taps. Raw IP addresses and user-agent strings are not stored.

## Files changed

- `app/provider/(workspace)/enquiries/page.tsx`
- `app/provider/(workspace)/enquiries/actions.ts`
- `app/provider/(workspace)/enquiries/read-marker.tsx`
- `app/provider/(workspace)/analytics/page.tsx`
- `app/api/events/route.ts`
- `lib/supabase/database.types.ts`
- `e2e/provider-enquiries-analytics.spec.ts` (gated by `E2E_WP11_RUN=true`)
- `supabase/migrations/20261202000014_dedupe_daily_listing_views.sql`
- `REMAINING_WORK.md`

## Validation and rollout

- TypeScript/TSX syntax transpilation is checked separately from a full typecheck.
- Gated Playwright coverage was added for inbox controls, opening a seeded enquiry, Featured date-range switching and the Listed-plan lock preview.
- A full `tsc --noEmit` is not conclusive in this workspace because project dependencies and Next/React/Supabase declarations are not installed. No `node_modules` directory is present.
- No production build, Playwright run, live Supabase migration or staging enquiry/analytics test has been executed here.
- Apply migrations 001–014 to the non-production Supabase project, then test as two separate providers to confirm inbox isolation, read state, all three status changes, WhatsApp/email links, Featured metrics and the Listed lock screen.
- Confirm a repeated view from the same visitor within one UTC day creates one view row, a new UTC day can create another, and a signed-in provider/admin visit is skipped.
