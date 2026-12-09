# WP13 — Content system

## Implemented

### Admin
- Added `/admin/posts` to the protected admin navigation.
- Added content list with type, status, town and category filters, title search, scheduled-state label and bulk publish/archive actions.
- Added blog and journal draft creation and a full editor at `/admin/posts/[id]`.
- Added auto-generated editable slugs (the database's existing `unique(type, slug)` constraint remains authoritative).
- Added 320-character excerpt counter, category, town, tags, cover alt text, SEO title/description counters and live search-result preview.
- Added `is_featured` editorial toggle for the bento lead row.
- Added Tiptap editing for headings, bold, italic, lists, links, quotes, images and horizontal rules. Pasted Word/Google Docs HTML is stripped of styling/unsupported attributes before Tiptap parses it.
- Added browser-side image resize and WebP conversion before upload to the existing public `post-covers` bucket. Inline images are uploaded to the same bucket.
- Added server-side HTML sanitisation with `isomorphic-dompurify`; only allow-listed tags/attributes survive, and inline images must point to the `post-covers` bucket.
- Added draft autosave (drafts only), a shared public-article preview under `/preview/[id]`, and the seven disabled AI tool slots reserved for WP14.
- Admin page and server actions call `requireAdmin()`. The editor writes through the authenticated Supabase client and existing admin RLS policies.

### Public
- Replaced the `/blog` and `/journal` placeholders with searchable, filterable, paginated content feeds and a bento lead row.
- Added distinct visual treatment: practical guide cards for blog and larger image-led journal cards.
- Added `/blog/[slug]` and `/journal/[slug]` with metadata, cover images, author/date, reading-time estimate, long-article TOC, related posts, share actions, and town accommodation panel.
- Added Article and BreadcrumbList JSON-LD and Open Graph cover images.
- Unpublished and future-dated posts return 404 / are excluded from public queries. Existing posts RLS also enforces the publication cutoff.
- Existing landing-page and location-page post feeds continue to consume published posts through their existing queries and RLS.

### Database
- Added migration `20261209000016_wp13_content_seed.sql` for `posts.is_featured`, `posts.author_name`, a featured-feed index, and three idempotent editorial draft seeds.
- Seeded drafts: “Where to stay in Ilorin” (blog), “Where to stay in Offa” (blog), and “A weekend in Omu-Aran” (journal). All factual content is marked `[WRITE ME]` for editorial verification.
- Updated the local database type snapshot for the two new columns. Regenerate from the linked Supabase project after applying migrations.

## WP14 / WP16 boundaries
- AI controls are placeholders only; no AI provider calls or AI usage writes are implemented in WP13.
- Sitemap generation is not changed; post sitemap inclusion and lastmod remain WP16.

## Validation status
- Source files and migration were added to the WP12 project archive.
- A TypeScript transpilation syntax pass covered all 16 new/changed WP13 TypeScript files with zero syntax errors.
- `npm install` could not complete in this execution environment (dependency registry access timed out), and the archive does not contain `node_modules`; therefore Next.js production build, ESLint, Vitest and Playwright have **not** been run here.
- No remote Supabase migration was applied and no live storage upload was performed.
- Before deployment: run `npm install`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, apply Supabase migrations, regenerate database types, and verify authenticated admin uploads plus future-dated publication against the target project.
