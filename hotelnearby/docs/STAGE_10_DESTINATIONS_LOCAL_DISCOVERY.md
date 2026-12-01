# Hotelnearby Stage 10 — Destinations, Locations & Local Discovery

## Implemented against the Stage 9 source

- Preserved the existing Nigeria-first location hierarchy (`country → state → city_town → neighbourhood → landmark`), all 36 states + FCT reference data, launch towns, destination publication gates, nearby directory and events modules.
- Added additive migration `202612010021_stage10_destinations_local_discovery.sql`:
  - `public_neighbourhood_routes` view (neighbourhoods under published cities only)
  - `list_public_properties_for_location` RPC (approved active properties for a city)
  - `destination_discovery_summary` view (real metrics only)
  - `city_directory_counts` view (published+verified attractions, businesses, events)
  - Optional `destination_profiles.featured` flag for discovery
- Destination detail pages now surface live approved property cards, directory counts and neighbourhoods when data exists.
- Destinations index shows published/featured destinations with actual approved property counts.
- Neighbourhood pages at `/destinations/[city]/neighbourhoods/[neighbourhoodSlug]` (only for published parent cities).
- Admin destination controls include a “Feature in destination discovery” toggle.
- Empty / thin destinations remain unpublished or labelled upcoming; no invented accommodation counts.

## Empty-destination rules (unchanged and reinforced)

- Publication still requires the configured thresholds (approved properties, verified local content, editorial summary length) plus administrator review.
- Public pages never invent listing counts.
- Upcoming destinations remain `noindex` and show preparation notices rather than thin content presented as complete.

## Key routes

| Route | Purpose |
|-------|---------|
| `/destinations` | Nationwide discovery, search, states, published/featured |
| `/destinations/state/[stateSlug]` | State coverage (all 36 + FCT) |
| `/destinations/[slug]` | City/town destination guide + live listings |
| `/destinations/[slug]/neighbourhoods/[neighbourhoodSlug]` | Neighbourhood context |
| `/nearby/[city]` | Local attractions & businesses |
| `/events` | Events directory |
| `/admin/destinations` | Destination administration |
| `/admin/nearby-directory` | Attractions & local businesses |
| `/admin/events` | Events moderation |

## Migration

Apply `supabase/migrations/202612010021_stage10_destinations_local_discovery.sql` after Stage 9’s migration. Additive only.

## Validation status

Source-level checks are prepared for this package. Full Next.js build, live Supabase migration, RLS tests and browser QA require project dependencies and credentials and are not claimed as completed here.
