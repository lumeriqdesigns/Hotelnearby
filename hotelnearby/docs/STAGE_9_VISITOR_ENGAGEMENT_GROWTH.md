# Hotelnearby Stage 9 — Visitor Engagement & Growth

## Implemented against the Stage 8 source

- Preserved the existing visitor tools foundation (`saved_properties`, `recently_viewed`, `comparisons` / `comparison_items`, local-storage anonymous state, `/my-travel` and `/travel-tools`).
- Raised the comparison limit from 3 to **4** properties (database constraint, API and client rules).
- Expanded the visitor dashboard into tabbed sections: Saved properties, Recently viewed, Compare, My enquiries, Planning tools.
- Added shareable comparison links via `/compare?properties=slug1,slug2,...` (max 4, public approved listings only).
- Linked enquiries to signed-in users (`property_enquiries.user_id`) so visitors can see their own enquiry history under My travel.
- Added honeypot spam protection on the property enquiry / report form.
- Introduced lightweight `property_engagement_events` table and `record_property_engagement` RPC for real platform signals: view, save, unsave, compare, uncompare, enquiry, WhatsApp click, phone click, share, copy_link.
- Wired engagement recording into property detail actions, share buttons, mobile contact bar and enquiry success path.
- Enhanced sharing UI (native share, copy link, WhatsApp) with engagement tracking and existing Open Graph metadata.
- Provider dashboard continues to surface new enquiries; no fabricated analytics.

## Migration

Apply `supabase/migrations/202612010020_stage9_visitor_engagement.sql` after the Stage 8 migration (`202612010019_stage8_verification_hardening.sql`). The migration is additive and backward-compatible.

## Key routes and APIs

| Area | Route / API |
|------|-------------|
| Visitor dashboard | `/my-travel`, `/travel-tools` |
| Shareable comparison | `/compare?properties=slug1,slug2` |
| Visitor tools sync | `GET/POST /api/visitor-tools` |
| Enquiry history | `GET /api/visitor-enquiries` |
| Engagement events | `POST /api/engagement` |
| Property contact | `POST /api/property-contact` (unchanged contract + honeypot) |

## Privacy and product rules retained

- No booking, availability calendar or guest payment flows.
- Anonymous state remains in `hotelnearby.visitor.v1` local storage.
- Engagement events store optional `user_id` and a non-PII client hash only; no raw IP addresses.
- Recommendations and popular signals use real recorded activity only; no fabricated statistics.

## Validation status

Source-level checks and archive integrity are prepared for this package. A full Next.js build, live Supabase migration, RLS integration tests and browser QA require project dependencies and credentials and are not claimed as completed in this stage package.
