# Hotelnearby Stage 11 — Travel Journal, Events & Content Management

## Implemented against the Stage 10 source

Preserved and extended the existing Travel Journal CMS (`202611250015`) and events directory (`202611250016`).

### Travel Journal
- Full editorial workflow retained: draft, in review, schedule, publish, unpublish, preview.
- Categories (10 seeded), tags, destination/property/article linking, SEO fields, cover image upload.
- **Featured articles** (`blog_articles.is_featured`) with journal homepage highlights and admin toggle.
- **Tag archive pages** at `/journal/tag/[slug]` via `public_journal_tags`.
- **Author profiles** table + public pages at `/journal/authors/[slug]`.
- Article tags link to tag archives; related content and JSON-LD retained.
- Quality gates for publish/schedule unchanged (≥500 body chars, SEO description, HTTPS image + alt).

### Events directory
- Existing verified events listing, filters, city detail pages retained.
- **Public event submission** at `/events/submit` with honeypot + rate-limited RPC.
- Submissions stored in `event_submissions` for staff moderation (no auto-publish).
- Hotelnearby still does not sell tickets.

### Editorial tools
- Markdown body editor, image upload to `journal-images` bucket, category management.
- Featured flag, related articles, author selection among content staff.
- Scheduled publish via existing billing/cron path that re-checks quality gates.

### SEO & discovery
- Category pages, tag pages, author pages, Open Graph / Twitter cards, Article JSON-LD.
- Sitemap continues to include published articles and active categories.
- Empty journal remains honest when no articles are published (`noindex` until content exists).

## Migration

Apply `supabase/migrations/202612010022_stage11_travel_journal_events_cms.sql` after Stage 10. Additive only.

## Key routes

| Route | Purpose |
|-------|---------|
| `/journal` | Journal index, featured, categories, tags |
| `/journal/[slug]` | Article (SEO + structured data) |
| `/journal/category/[slug]` | Category archive |
| `/journal/tag/[slug]` | Tag archive |
| `/journal/authors/[slug]` | Author profile |
| `/journal/preview/[id]` | Private preview |
| `/admin/travel-journal` | Editorial dashboard |
| `/events` | Events directory |
| `/events/submit` | Public event proposal |
| `/events/[city]/[slug]` | Event detail |
| `/admin/events` | Events moderation |

## Validation status

Source-level package prepared. Full build, live migration, RLS and editorial QA require project credentials and are not claimed complete in this archive.
