# WP3 report — Design system and site shell

## What changed

### Design tokens and typography
- Added the five brand colours as CSS variables and Tailwind colour tokens: pine `#0E3B35`, lagoon `#1F7A6D`, saffron `#E9B949`, mist `#E9F1EE`, ink `#0B1F1C`.
- Added a shared radius scale and root-level Bricolage Grotesque / Figtree font loading.
- Kept auth pages on the same inherited font variables and extracted the original Hotelnearby wordmark into `components/auth/logo.tsx`.
- Removed decorative gradient washes from the auth shell.

### Components
- `components/ui`: GlassCard, BentoGrid, BentoTile, Button, IconButton, Input, Textarea, Select (existing Radix implementation retained), Checkbox, Switch, FormField, Chip, Badge, Tabs (existing Radix implementation retained), PriceTag, Avatar, card/list/table skeleton helpers, EmptyState, ErrorState, Sonner toast export, ConfirmDialog, Pagination and Breadcrumbs.
- `components/layout`: SiteNavbar, server-side auth-aware navbar wrapper, SiteFooter, PageContainer, SectionHeading, CookieNotice and design showcase.
- Added a root Sonner Toaster.

### Site shell and routes
- Public route group now wraps Home, Accommodations, Pricing, Blog, Journal, About, Contact, Privacy and Terms in the shared navbar/footer/cookie shell.
- SiteNavbar includes the requested link order, `aria-current`, auth-aware Log in/Dashboard link, `/register` CTA, sticky glass treatment, scroll-solid background and mobile glass menu. The mobile CTA remains outside the menu.
- SiteFooter reads up to three active launch towns from `locations` and contact/social details from `public_site_settings()`. Empty values are omitted.
- CookieNotice stores only an essential-cookie acknowledgement in a first-party cookie and links to `/privacy`; no analytics cookies are set.
- Added a matching 404 page and a minimal `/register` placeholder so the navigation CTA does not lead to a missing route before WP4.
- Added `/design` with `robots: noindex, nofollow, noarchive` metadata and an interactive component gallery. It is temporary and should be removed in WP16.

## Assumptions
- The three launch towns are the first three active `locations` rows ordered by `sort_order`; no town names or contact details are hardcoded in the footer.
- `public_site_settings()` returns the existing `site_contact` and `social_links` JSON objects created by migration 008.
- `/register` is a temporary explanatory placeholder until the authentication implementation step replaces it.
- The auth and public layouts share font variables from the root layout; the auth layout no longer downloads duplicate font instances.

## How to test by hand
1. Run `npm install`, then `npm run dev`.
2. Open `/` and confirm the home page, desktop navigation and footer.
3. At 375px, open the hamburger menu, use each link, verify the List your hotel button remains visible, and press Escape to close the menu.
4. At 768px, inspect the six-column tablet bento layout and two-column footer.
5. At 1280px, inspect the 12-column bento layout and full desktop navigation.
6. Scroll the home page and confirm the sticky navbar becomes more opaque after a few pixels.
7. Visit `/accommodations`, `/pricing`, `/blog`, `/journal`, `/about`, `/contact`, `/privacy`, `/terms`, `/register` and a nonexistent route.
8. Visit `/design`, exercise the buttons, form controls, chips, tabs, dialog, toasts and pagination. Confirm the page has noindex metadata.
9. Clear the `hotelnearby_cookie_choice` cookie and reload to test the cookie notice; dismiss it and reload to confirm the choice persists.
10. Populate `site_contact` and `social_links` through the existing admin-managed settings and confirm only non-empty values appear in the footer.

## Validation
- TypeScript/TSX syntax transpilation: **PASS** — 89 files parsed.
- `npm install --no-audit --no-fund`: **BLOCKED** — timed out at 120 seconds; no `node_modules` or lockfile was created.
- `npm run typecheck`: **BLOCKED** — dependencies and React/Next type declarations are unavailable; output is dominated by missing modules and JSX types.
- `npm run lint`: **BLOCKED** — `eslint: not found` because dependencies could not be installed.
- `npm run build`: **BLOCKED** — `next: not found` because dependencies could not be installed.
- Browser checks at 375px, 768px and 1280px: **NOT RUN** — no installed Next.js runtime/browser dependencies in this environment. Responsive breakpoints are implemented but require local visual review.
- Live footer data: **NOT VERIFIED** — the Supabase project is not linked and no live credentials are available in this workspace.

## Known gaps
- The listed public pages are structured placeholders; full marketing, legal, pricing and content copy belongs to later work packages.
- The register route is a placeholder pending WP4.
- Footer data will show its empty-state fallback until the public settings and active launch-town rows exist in the connected database.
- `/design` must be removed in WP16.
- Build, lint, browser and live Supabase verification remain outstanding because dependencies and project access are unavailable here.

## What the next step needs
- WP4 can replace the `/register` placeholder with the actual provider registration flow.
- To complete verification, install dependencies locally and connect a non-production Supabase project using the protected DB workflow from WP2. Do not paste secrets into chat.
