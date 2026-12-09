# Hotelnearby WP16 — SEO, performance, accessibility and polish

**Implementation date:** 9 December 2026  
**Base project:** WP15  
**Status:** Source changes implemented; production/staging verification still required.

## SEO

- Added `app/sitemap.ts` with public static pages, active towns, published blog/journal posts, and approved/unpaused listings. Listing URLs are included only when `provider_has_active_access` returns true. Dynamic entries use `updated_at` / `published_at` for `lastModified`.
- Added `app/robots.ts`; blocks `/admin`, `/provider`, `/api`, auth routes, private previews and the removed design route. The sitemap URL uses `NEXT_PUBLIC_SITE_URL`.
- Added `noindex` metadata to auth route-group pages, provider workspace and admin workspace layouts. Preview and offline/server-error pages are also noindex.
- Static public pages have distinct titles/descriptions and canonical paths. Listing, town, blog and journal detail pages use `generateMetadata` with canonical URLs, Open Graph and Twitter large-image metadata.
- Added generated OG artwork at `/og` using `next/og`; listing, town and post metadata create per-page title/description artwork URLs.
- Added home-page `Organization` and `WebSite` JSON-LD with `SearchAction`; hotel pages use `LodgingBusiness`; blog/journal articles use `Article`; breadcrumbs are added to detail and public index/information pages.
- Added a shared `BreadcrumbJsonLd` component.
- No slug-history table or migration was created. A durable old-slug redirect requires an approved slug-history design; request approval before adding it, as specified.

**Google Rich Results Test:** Not run. This archive is not deployed to a public URL and `.env.example` points to localhost. The JSON-LD is emitted by the source, but Google’s URL-based Rich Results tester needs the deployed public URL. Run the test after staging deployment for home, one listing, one town and one article. Do not treat source inspection as Google validation.

## Performance

- Public listing, town, post and home reads use `unstable_cache` with revalidation tags. Provider/admin listing writes and admin post/location writes invalidate the corresponding tags and paths.
- Added route-level loading skeletons for public, auth, admin and provider route groups; provider onboarding has its own skeleton.
- Added `Suspense` boundaries for the home page and blog/journal indexes.
- Replaced raw `<img>` usage with `next/image`, including sanitized inline article images rendered through `html-react-parser`; added the Unsplash remote image host to `next.config.ts`. Next Image negotiates modern formats; existing upload flow already converts provider/post imagery to WebP.
- The home hero is the only globally prioritized image. Featured post and article covers are page-level hero images; the gallery lightbox is not prioritized.
- Fonts remain `next/font/google` with Latin subsets and `display: 'swap'`.
- Removed `/design`, its unused `design-showcase` client component, and three unreferenced UI client wrappers (`chip`, `dropdown-menu`, `sheet`) plus the unused dropdown-menu Radix dependency. No debug route was found in `app/`.
- Added optional Sentry integration (`@sentry/nextjs`) with PII scrubbing: user identity, request bodies, cookies, headers, query strings, event messages and breadcrumb payloads are removed. Session replay is disabled; monitoring is off unless a DSN is configured.
- Analytics remain first-party `listing_events` only. No third-party analytics script was added. The existing cookie notice sets only an essential preference cookie; it explicitly states there are no analytics cookies.
- Added a small service worker that caches the offline fallback page and serves it for failed navigation requests. It does not cache chat POSTs or conversation messages.

### Largest client-side source modules

These are source-file sizes, **not compiled JavaScript bundle measurements**. A production build and bundle analyzer are still needed for actual chunk sizes.

| Client component | Source size |
|---|---:|
| `components/provider/listings/listing-editor.tsx` | 33.6 KB |
| `components/admin/posts/post-editor.tsx` | 16.9 KB |
| `components/public/hotelnearby-chat.tsx` | 13.0 KB |
| `components/provider/onboarding-form.tsx` | 11.0 KB |
| `components/billing/plan-banner.tsx` | 8.2 KB |
| `components/provider/listings/listing-list.tsx` | 7.4 KB |
| `components/public/accommodation-results.tsx` | 5.6 KB |
| `components/auth/password-input.tsx` | 5.6 KB |
| `components/ui/select.tsx` | 5.1 KB |
| `components/provider/provider-shell.tsx` | 5.0 KB |
| `app/(auth)/register/register-form.tsx` | 4.8 KB |
| `components/public/enquiry-form.tsx` | 4.3 KB |

## Accessibility

- Added visible skip links for public and admin areas and ensured main landmarks on the public, auth, admin and provider shells.
- Added global high-visibility focus outlines and `prefers-reduced-motion` handling.
- Set form controls to 16px to prevent mobile Safari input zoom, including controls styled with smaller Tailwind text utilities.
- Improved field error associations (`aria-describedby` / `aria-invalid`) in provider listing validation and registration; enquiry phone/email hints and message guidance are now associated with their controls.
- Strengthened secondary text contrast and changed the on-photo glass card to a dark pine glass surface. Added solid dark/light glass fallbacks when `backdrop-filter` is unsupported. Palette contrast calculations for key solid pairs: white on pine `#0E3B35` ≈ 12.38:1; white on lagoon `#1F7A6D` ≈ 5.17:1; ink `#0B1F1C` on saffron `#E9B949` ≈ 9.37:1; ink at 65% on white ≈ 5.39:1. These calculations do not replace visual sampling on actual property photos.
- Added Playwright smoke tests for 375px public-page overflow, main landmarks, skip-link keyboard focus, login labels and enquiry fields when a live listing exists.

**Not tested in this environment:** full keyboard traversal of every admin/provider/auth flow; actual 375px mobile viewport with the on-screen keyboard open; NVDA, VoiceOver or another screen reader on login, enquiry and listing forms; contrast sampling over actual production light/dark property photos. The E2E tests were added but not run.

## Polish

- Added public and root error boundaries, global error page, 404, explicit `/500` page and `/offline` fallback.
- Added consistent root Sonner toaster host; existing UI actions can use the shared toast system.
- No print styles were added.

## Verification performed

- ZIP input archive integrity: passed before extraction.
- TypeScript/TSX syntax transpilation: **289 files, zero syntax diagnostics**.
- `package.json` JSON parse: passed.
- Full `tsc --noEmit`, lint, Vitest, Playwright and `next build`: **not completed** because this working archive has no `node_modules` installed. `tsc` output is dominated by missing Next.js/React/Sentry/dependency declarations and cannot be treated as a meaningful project typecheck.
- No production server, Supabase project, deployed domain, Google Rich Results URL test, Lighthouse run or live Sentry DSN was available.

## Staging release checklist

1. Set `NEXT_PUBLIC_SITE_URL` to the final HTTPS domain (not localhost), and configure Supabase environment values.
2. Install dependencies (`npm install`) to install the newly added `@sentry/nextjs` and `html-react-parser` dependencies, then run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e` and `npm run build`.
3. Set `SENTRY_DSN` and/or `NEXT_PUBLIC_SENTRY_DSN` only if you want monitoring enabled. Keep the DSN configured for the correct environment.
4. Deploy, then inspect `/sitemap.xml`, `/robots.txt`, canonical URLs, Open Graph images and JSON-LD.
5. Run Google Rich Results Test on the deployed home, listing, town and article URLs.
6. Run mobile Lighthouse against the deployed home, accommodations index, listing detail and article pages; verify the requested 85/95/95/100 targets.
7. Complete keyboard-only and screen-reader checks on login, enquiry and listing forms. Test 375px with the actual mobile keyboard open.
8. Confirm the offline fallback by loading the public site once, then disabling network and navigating to `/`.
