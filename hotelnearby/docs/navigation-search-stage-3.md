# Stage 3 — Navigation and search experience

## Scope

Stage 3 refines the global public navigation and makes search accessible from both the homepage and search-results page. It retains the existing public search RPC, GET-based query parameters, filtering, sorting, pagination, and approved-active-listing publication rules.

## Navigation

- Desktop primary navigation prioritises Destinations, Accommodation, Travel Journal, and Events.
- Search stays, List your property, and Sign in remain distinct high-visibility actions.
- Secondary destinations (Nearby places, Travel tools, My travel, About, Contact) remain available in the mobile menu.
- Tablet/mobile navigation remains an accessible disclosure menu and closes on route change or Escape.
- Header remains sticky with a light surface, subtle border and shadow, using the approved navy identity.

## Search experience

- Homepage search retains `q`, `category`, `minPrice`, and `maxPrice` GET parameters.
- Search results page now includes a prominent edit-search form for location/property, accommodation type, minimum price and maximum price.
- The existing detailed filter form remains available for bedrooms, bathrooms, guest capacity, amenities, features, verification and sort.
- Search remains URL-shareable and bookmarkable.
- Search results continue to come from `search_public_properties`, exposing only approved active properties.
- No booking dates, reservations, guest payments or booking availability calendars are introduced.

## Verification status

Source-level review completed. The archive did not include `node_modules`; run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` in the local environment before merging/deploying. Supabase integration requires the configured environment and real approved test listings.
