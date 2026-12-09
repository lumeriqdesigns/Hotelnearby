# WP7 — Visitor experience

## Delivered

### 1. Public accommodations search
- Implemented `/accommodations` with server-rendered first page (12 records), URL-driven GET filters for title, town, property type, price range and amenities, plus Recommended, Price low to high, Price high to low and Newest ordering.
- Title search uses PostgREST `ilike('%term%')`, which can use the existing `listings_title_trgm` GIN trigram index.
- Recommended ordering is `rank DESC, created_at DESC`; town-scoped browse requests can use the existing partial browse index on `(location_id, rank DESC, created_at DESC)`.
- Implemented append-style Load more through `/api/accommodations`, returning 12 records at a time, preserving filters and ordering. The first page is rendered by the server; appended pages have skeleton placeholders.
- Cards use `next/image` with responsive `sizes`, title, town, starting price/contact-for-price, up to three amenity icons and Featured badge. Includes placeholder image, long-title wrapping and empty state with clear-filters action.
- Added an optional Near me control. It requests browser geolocation only after a click and sorts the already-loaded results in the browser with the Haversine formula. This avoids a new PostGIS dependency/RPC and does not delay initial server rendering. Listings without coordinates sort after geolocated listings. Permission denial/unavailability displays a friendly fallback; town selector remains available.

### 2. Location landing pages
- Added `/locations/[slug]` for every active row in `locations`, including Ilorin, Offa, Omu-Aran and future locations.
- Renders the location description, optional cover image, featured-first live listings, and the latest six published blog/journal posts only when posts exist.
- Unknown/inactive slugs call `notFound()`.

### 3. Public listing detail
- Added `/accommodations/[slug]` with bento photo gallery (one large and up to four small images), Show all photos lightbox, keyboard navigation (Escape/arrow keys) and touch swipe navigation.
- Renders title, town, type, provider verification badge, description, amenities, price range, address and optional Google Maps link.
- Adds a sticky glass contact panel (mobile bottom sheet) with tel, WhatsApp prefilled with the property name, enquiry scroll action and share action. Missing phone/WhatsApp buttons are omitted.
- No-photo placeholder and missing-price fallback are included.
- Adds `Hotel` or `LodgingBusiness` JSON-LD, canonical metadata and Open Graph cover image.

### 4. Visitor enquiries
- Added an inline enquiry form with name, phone/email (at least one), 5–1000 character message, optional dates/guest count, required consent and Privacy Policy link.
- Honeypot submissions return a success-shaped response without inserting data.
- Server action validates with Zod, enforces `enquiry` 5/hour per salted IP hash, checks the listing is approved, unpaused and has active provider access, then inserts using a stateless anon-key server client with no `.select()`.
- Database trigger derives provider_id and queues the existing enquiry email outbox record. Success confirmation says the hotel will contact the visitor and offers available call/WhatsApp links.

### 5. Event tracking
- Added `POST /api/events` for view/call/whatsapp/share.
- Validates event payload, checks approved/unpaused listing and active provider subscription, skips known bots, listing owner and admins, rate-limits 120 events/10 minutes by IP hash and signed-in user, computes daily `visitor_key` with `lib/privacy.ts`, and inserts through service role.
- View event fires once per component page load; a component ref prevents duplicate effect execution during React development Strict Mode.
- Call, WhatsApp and share events use `navigator.sendBeacon` on interaction.

### 6. Private preview and visibility
- Public visitor pages use a stateless anon client rather than reusing the visitor's authenticated cookie. This prevents provider/admin RLS policies from exposing their own drafts in public browse results.
- Listing detail explicitly checks approved status, pause flag and provider active-access RPC; RLS also restricts public rows. Draft, pending, rejected, paused and lapsed-subscription listings therefore return 404 through public URLs.
- Added a Preview button to the provider editor and a provider-authenticated private preview route under `/provider/listings/[id]/preview`. It verifies listing ownership and does not expose a public preview URL.

## Existing database objects reused

No new migration is required for WP7. The existing schema already includes the trigram title index, browse index, `locations`, `listing_images`, `enquiries`, `listing_events`, `rate_limit_hit`, `provider_has_active_access`, the public published-post policy and the enquiry outbox trigger. Public event inserts remain service-role-only.

## Tests and verification

- Added unit tests for Haversine distance and enquiry validation.
- Added Playwright smoke tests for URL-based search, unknown location 404 and unknown listing 404.
- TypeScript/TSX syntax transpilation: 156 files, zero syntax diagnostics.
- `package.json` parses as valid JSON.
- Full TypeScript typecheck, ESLint, Vitest execution, Playwright execution, production build and live Supabase verification were not run because dependencies are absent (previous npm installs timed out) and no linked non-production Supabase credentials/database are available.
- No remote database or production data was changed.

## Important implementation choices / follow-up

- Near me sorts the loaded page(s) in client code using Haversine; it does not query a geospatial index or guarantee global-nearest results outside the loaded result pages.
- The lightbox supports Escape/arrow-key navigation and touch swipes; a final accessibility/browser pass should verify focus trapping and screen-reader behavior.
- Apply migrations 001–011 to a disposable non-production project and run `npm run test`, `npm run test:e2e`, `npm run lint`, `npm run typecheck` and `npm run build` before production deployment.
