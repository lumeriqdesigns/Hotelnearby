# Production environment configuration

## Architecture

| Layer | Production service |
|-------|-------------------|
| App hosting | Vercel project on the `main` branch |
| Database / Auth / Storage | Dedicated **production** Supabase project |
| Payments | Paystack **live** keys (only after written approval) |
| Email | Supabase Auth SMTP (or configured custom SMTP) |
| Monitoring | Sentry (optional `SENTRY_DSN`) + Vercel / Supabase dashboards |
| Cron | Vercel Cron → `POST /api/cron/billing` with `Authorization: Bearer CRON_SECRET` |

Use a **separate** Supabase project for production. Never share the staging database.

## Vercel project

1. Create a Vercel project linked to the Hotelnearby repository.
2. Production branch: `main`.
3. Framework preset: Next.js.
4. Install command: `npm ci`
5. Build command: `npm run build`
6. Output: Next.js default.
7. Node.js: **22.x** (see `package.json` engines).
8. Attach the production domain and wait for SSL to become **Valid**.
9. Confirm the Vercel Cron job from `vercel.json` is registered (`/api/cron/billing` daily).

## Required environment variables (Vercel Production)

### Public (`NEXT_PUBLIC_*`)

| Variable | Example / notes |
|----------|-----------------|
| `NEXT_PUBLIC_APP_ENV` | `production` |
| `NEXT_PUBLIC_SITE_URL` | `https://www.your-domain.com` (canonical HTTPS origin, no trailing slash issues) |
| `NEXT_PUBLIC_SUPABASE_URL` | Production Supabase URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production anon (public) key |
| `NEXT_PUBLIC_SUPPORT_WHATSAPP` | E.164, e.g. `+2348012345678` |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` | `pk_live_...` only after live approval |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Optional GSC token |
| `NEXT_PUBLIC_BING_SITE_VERIFICATION` | Optional Bing token |

### Server-only (never `NEXT_PUBLIC_`)

| Variable | Notes |
|----------|-------|
| `SUPABASE_SERVICE_ROLE_KEY` | Production service role — server only |
| `PAYSTACK_MODE` | `live` only after written approval; otherwise `test` |
| `PAYSTACK_SECRET_KEY` | `sk_live_...` / `sk_test_...` matching mode |
| `PAYSTACK_WEBHOOK_SECRET` | Prefer dedicated webhook secret when available |
| `CRON_SECRET` | Long random string; Vercel Cron Authorization bearer |
| `OPENAI_API_KEY` | Optional until AI Listing Guide is enabled in prod |
| `OPENAI_MODEL` | e.g. model id approved for production |
| `EMAIL_PROVIDER_API_KEY` | If using a transactional provider beyond Supabase SMTP |
| `SENTRY_DSN` | Optional error monitoring DSN |

## Supabase production project

1. Create a new project in the intended region (prefer close to Nigeria users if latency matters).
2. Apply **all** migrations in order under `supabase/migrations/` (forward-only).
3. Run `supabase/tests/schema_invariants.sql` on a copy or staging first; then validate production carefully.
4. Enable **Point-in-time recovery / daily backups** on the paid plan tier appropriate for production.
5. Storage buckets created by migrations (`journal-images`, verification private buckets, property media as defined) must remain with migration RLS policies.
6. Auth settings:
   - Site URL = production origin
   - Redirect allow-list: `/auth/callback`, `/auth/confirm`, password recovery paths, provider invitation accept
   - Password min length ≥ 10
   - Configure SMTP for reliable delivery
   - Rate limits and CAPTCHA as needed for abuse control
7. Bootstrap the **first administrator** out-of-band (see README). Never via public signup.

## Custom domain & SSL

1. Add domain in Vercel → DNS records as instructed.
2. Force HTTPS (Vercel default).
3. Set `NEXT_PUBLIC_SITE_URL` to the final canonical host (choose `www` or apex and redirect the other).
4. Confirm `https://<domain>/robots.txt` and `/sitemap.xml` resolve.

## Database backups

- Enable Supabase automatic backups / PITR.
- Document restore owner and RTO/RPO targets for the ops team.
- Do not run untested migrations directly on production; promote from staging.
