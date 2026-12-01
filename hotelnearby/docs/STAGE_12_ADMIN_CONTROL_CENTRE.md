# Hotelnearby Stage 12 — Administrator Control Centre & Platform Operations

## Implemented against the Stage 11 source

Unified the administrator experience around live database statistics, completed operational modules, and non-secret platform settings—without fabricating metrics or exposing secrets.

### Administrator overview (`/admin`)
Live metrics (via `admin_platform_overview` RPC with query fallbacks):
- Total / published / pending properties
- Pending verification
- Registered providers and visitors
- Active subscriptions and subscription revenue
- Paid promotions
- Engagement events (30d), enquiries (30d), open support tickets
- Recent audit activity and quick operation links

Dashes are shown when a source is unavailable—not zeros.

### Property, provider, trust, billing, content
- Property moderation: approve, request corrections, reject, suspend, reinstate, verification decisions (existing, retained)
- Organisations, users, permissions, trust queue (existing)
- Billing: plans, recent subscriptions, recent Paystack-linked payments, promotion prices, lifecycle settings
- Refunds, promotions, Travel Journal, events, destinations, nearby directory, support (linked)

### Platform settings (`/admin/settings`)
- `platform_settings` table for non-secret config (WhatsApp, contact email, SEO defaults, homepage copy, subscription defaults, tax label, notification flags)
- Updates audited via `set_platform_setting`
- Secrets remain in environment variables only

### Reports (`/admin/reports`)
- 30-day engagement, views, saves, enquiries, shares from Stage 9 event tables
- Top properties by views using `property_engagement_summary`

### Access control & audit
- `/admin/*` still requires administrator (or permitted editor_moderator for content modules)
- Server actions and RLS enforce roles independently
- Audit log retains sensitive actions; setting changes are audited

## Migration

Apply `supabase/migrations/202612010023_stage12_admin_control_centre.sql` after Stage 11.

## Validation status

Source package prepared. Full build, live migration, RLS and operational QA require credentials and are not claimed complete here.
