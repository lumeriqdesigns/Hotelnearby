# WP6 — Provider listing management

## Delivered

- Replaced the `/provider/listings` placeholder with provider-scoped listing cards, cover photos, town, status badges, rejection reason callouts, nightly price ranges, enquiry counts, a separate pause switch, edit links and confirmed delete actions.
- Added listing allowance display (`n of N listings used`) from the active subscription's `plans.listing_limit`, with an upgrade prompt at the limit and a photo allowance display in the editor.
- Added `/provider/listings/new` and `/provider/listings/[id]` with Basics, Details, Pricing, Photos, and Review and submit tabs.
- Added client and server Zod validation, typed `{ok,data}` / `{ok,error}` server-action results, autosave on tab change, explicit Save and a saved/unsaved indicator.
- Basics: 3–120 character title, supported property types, active town selector, address, optional paired coordinates and browser geolocation.
- Details: 5,000-character description, character counter, 14 fixed amenity chips and a maximum of five custom amenities.
- Pricing: naira input converted to integer kobo; maximum price must be greater than or equal to the starting price.
- Photos: browser resize to a maximum 1600px long side, WebP compression targeting under 300 KB, drag/drop upload, accessible move controls, cover selection, alt text, reorder, and deletion of both Storage object and metadata. Multi-photo upload assigns sequential positions; the reorder action verifies that the request contains every photo in the listing. Upload is performed through a Zod-validated server action to `listing-images/<user id>/<listing id>/<uuid>.webp`.
- Review checklist validates title, town, 80-character description, three photos and a starting price. The server rechecks actual DB data before changing the status to `pending`; submitting a valid new listing also saves it before submitting. The editor shows a saving/saved/unsaved indicator and uses an accessible confirmation dialog when deleting a photo.
- Existing `pending` listings remain pending during edits. Rejected listings can be resubmitted. Approved listing slugs remain unchanged.
- Added `AIAssistSlot` placeholder returning `null` for `field="description"`.
- Added `20261202000011_listing_slug_lock.sql`, preserving migrations 001–010. It extends `guard_listing_columns()` so providers cannot change a slug after approval.
- Added unit tests for listing schema constraints and photo storage-path/reorder validation, a DB security test for approved slug locking and pause independence, and gated Playwright listing-manager/responsive tests.

## Security and data handling

- Every listing write is a server action with runtime Zod validation and a typed result. Provider ID is taken only from the authenticated session, never from submitted data.
- Server actions require an active provider profile and use the service-role-backed `rate_limit_hit` helper with a user-scoped key (60 writes per 10 minutes). Rate limiting fails closed.
- Listing and photo ownership is additionally enforced by existing RLS, storage policies, listing quota triggers and photo quota triggers.
- Photo upload validates WebP MIME type, size no greater than 300 KB, user folder, listing folder and UUID filename. The server generates the public URL from the Storage bucket; clients cannot supply an arbitrary URL.
- Deleting a photo removes the Storage object and metadata row; deleting a listing removes its Storage objects before deleting the listing. Listing IDs and image IDs are validated as UUIDs.
- Slugs are generated with `slugify` and `uniqueSlug`. The database trigger is the final guard against changing an approved listing's slug.
- Prices are stored as integer kobo; no floating-point naira values are stored in the database.

## Verification

| Check | Result | Detail |
|---|---|---|
| TypeScript/TSX syntax transpilation | PASS | 140 `.ts`/`.tsx` files parsed with zero syntax diagnostics |
| Package manifest JSON | PASS | `package.json` parses |
| Migration static checks | PASS | Migration 011 has balanced dollar quoting and does not modify earlier migrations |
| Unit tests | NOT RUN | Vitest unavailable; npm dependency installation timed out |
| DB security tests | NOT RUN | Requires migrations 001–011 on a disposable non-production Supabase project |
| Playwright tests | ADDED / NOT RUN | Requires installed Playwright/browser and non-production provider credentials |
| Typecheck and lint | BLOCKED | Project dependencies are absent; global `tsc` reports missing Next.js, React, Supabase and Zod packages |
| Production build | NOT RUN | `next` package is not installed |
| Supabase migration application | NOT RUN | No linked non-production Supabase project or CLI credentials are available |
| Photo upload / plan quota behavior | NOT RUN | Requires live Storage policies and an active test subscription |
| Manual 375px, 768px, 1280px browser review | NOT RUN | No running browser preview in this workspace |

## Follow-up

1. Apply migrations 001–011 in order to a disposable non-production Supabase project.
2. Run `npm run db:types` against that project.
3. Install dependencies and run unit, DB and Playwright suites.
4. Test listing create/edit, pending edits, rejected resubmission, approved slug lock, pause/unpause, photo limits, cover changes, reorder and delete with a disposable provider account.
5. Visually inspect at 375px, 768px and 1280px.

No remote database was changed and no production data was accessed.


## WP6 implementation follow-up

A final pass corrected multi-file upload ordering so each photo receives a distinct sequential `position`, tightened server-side reorder validation so a caller cannot submit only a subset of a listing's photos, and reports failures when the cover or remaining-photo positions cannot be updated. The editor now starts new listings in an unsaved state, shows a saving indicator, can save a valid new listing as part of the submit action, and uses the shared confirmation dialog for photo deletion. Keyboard-accessible move-earlier/move-later controls complement drag reordering.

Validation was repeated after these changes: all 140 TypeScript/TSX files parse with zero syntax diagnostics; package manifest JSON parses; SQL dollar-quote balance checks pass. Dependency installation was attempted again and timed out, so runtime tests, lint, typecheck, build, Supabase migration application and visual browser checks remain unverified.
