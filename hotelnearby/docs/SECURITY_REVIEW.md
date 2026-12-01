# Hotelnearby security review (Stage 14)

## Threat model (summary)
- Public readers of approved listings and published content
- Authenticated visitors (saved lists, enquiries)
- Providers managing own organisation properties and billing
- Administrators / staff with elevated platform controls
- External: Paystack webhooks, OpenAI API, cron callers

## Trust boundaries
1. Browser → Next.js (public env only)
2. Next.js server → Supabase (anon SSR client or service role admin client)
3. Next.js server → Paystack / OpenAI (secret keys)
4. Cron → billing route (`Authorization: Bearer CRON_SECRET`)

## Key controls
- Role checks in layouts and every mutating server action
- Supabase RLS + SECURITY DEFINER RPCs with fixed `search_path`
- Paystack webhook HMAC verification + deduplicated event log
- Admin client (`SUPABASE_SERVICE_ROLE_KEY`) only on server routes/pages that re-check administrator or provider ownership
- No guest booking/payment objects in schema
- Production indexing gated by `NEXT_PUBLIC_APP_ENV`

## Residual risks
- CSP bootstrap exceptions (`unsafe-inline` / `unsafe-eval`)
- Dependency supply-chain (lockfile + CI)
- Human error granting `content.manage` / `events.manage` broadly
- Staging data leakage if production keys used in non-prod

## Recommended next hardening (post-RC)
1. Nonce-based CSP for scripts
2. Playwright authz matrix tests
3. Periodic access review of `platform_permission_grants`
4. WAF / rate limits at the edge for `/api/*`

## Patch — promotion analytics hardening (post Stage 15 review)

**Issue:** `/api/promotions/impression` and `/api/promotions/[id]/click` used the service-role admin client for public writes.

**Change:**
- New migration `202612010024_harden_promotion_analytics.sql`
  - `record_promotion_analytics_event(...)` — validates live promotion, optional session-hash rate limits, inserts analytics; granted to `anon`/`authenticated` only as EXECUTE
  - `get_live_promotion_redirect(uuid)` — resolves approved property slug for click redirects
- API routes no longer call `createSupabaseAdminClient`
- Isolate-level rate limits: 60 impressions / 30 clicks per client key per minute
- Shared helper: `src/lib/security/rate-limit.ts`
- Unit test: `tests/unit/rate-limit.test.ts`

Apply migration `024` on every environment before relying on the new routes.
