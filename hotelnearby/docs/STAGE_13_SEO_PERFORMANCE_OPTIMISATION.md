# Hotelnearby Stage 13 — SEO, Performance & Technical Optimisation

## Implemented against the Stage 12 source

Additive improvements on the existing SEO foundation (robots, sitemap, metadata, structured data, breadcrumbs).

### 1. Technical SEO
| Item | Status |
|------|--------|
| Dynamic metadata | Per-route `generateMetadata` on properties, destinations, journal, events, categories |
| Canonical URLs | Root, property, destination, journal, accommodation landings |
| XML sitemap | Expanded: static pages, all 36 states + FCT, published destinations, quality-gated properties, journal articles/categories/tags, nearby, events |
| robots.txt | Production allowlist; disallow private/admin/search/tools; Googlebot & bingbot rules; non-production disallow all |
| Breadcrumbs | Shared UI with BreadcrumbList JSON-LD |
| Structured data | Organization, WebSite (+ SearchAction), BreadcrumbList, LodgingBusiness (properties), Article (journal), FAQPage |
| Open Graph / Twitter | Root defaults + page-level images/titles |
| Heading hierarchy | Design system typography components; page templates use single H1 |

### 2. Page optimisation focus
- Homepage, destinations, state pages, accommodation category landings
- Property detail (index only when description/media thresholds met)
- Journal articles, categories, tags
- Events directory and detail
- Thin/empty pages remain `noindex` or unpublished

### 3. Performance
- `next.config`: compression, AVIF/WebP image formats, remotePatterns for Supabase/CDN hosts
- Long-cache headers for hashed static assets; sitemap `s-maxage=3600`
- Sitemap `revalidate = 3600`
- Skip-to-content already present; mobile nav keyboard Escape support retained
- Prefer server components; client islands limited to interactive controls

### 4. Accessibility
- Skip link to `#main-content`
- Breadcrumb `nav` + `aria-current`
- Mobile menu `aria-expanded` / `aria-controls` / Escape closes
- Forms retain labels; image alt preferred from provider/editorial data
- Theme contrast via design tokens (manual audit still required in staging)

### 5. Mobile
- Responsive shell, sticky mobile contact bar on property pages
- Comparison tables horizontally scrollable
- Touch-friendly min heights on primary controls

### 6. Search engine readiness
- Optional `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` and `NEXT_PUBLIC_BING_SITE_VERIFICATION` meta tags
- Sitemap and robots point to production host only when `NEXT_PUBLIC_APP_ENV=production`
- Duplicate control via canonicals; private routes disallowed
- Web app manifest (`/manifest.webmanifest`) for install/metadata

## Environment variables (optional)
```
NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=
NEXT_PUBLIC_BING_SITE_VERIFICATION=
```

## Follow-up (not claimed complete in this package)
- Live Lighthouse CI against production URLs
- Full keyboard and screen-reader pass on every form
- Content-Security-Policy once final third-party origins are fixed
- Redirect map for any retired slugs after go-live

## Validation status
Source-level SEO/performance changes packaged. Full Lighthouse, Search Console submission and device QA require a deployed environment and are not claimed as passed here.
