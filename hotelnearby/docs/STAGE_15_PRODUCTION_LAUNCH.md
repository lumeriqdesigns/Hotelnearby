# Hotelnearby Stage 15 — Production Launch & Deployment Readiness

## Deliverables

| Deliverable | Location |
|-------------|----------|
| Production environment guide | `docs/launch/PRODUCTION_ENVIRONMENT.md` |
| Paystack production guide | `docs/launch/PAYSTACK_PRODUCTION.md` |
| Email & notifications | `docs/launch/EMAIL_AND_NOTIFICATIONS.md` |
| Content preparation | `docs/launch/PLATFORM_CONTENT_PREP.md` |
| Monitoring | `docs/launch/MONITORING.md` |
| Administrator handover | `docs/launch/ADMINISTRATOR_HANDOVER.md` |
| Production checklist | `docs/launch/PRODUCTION_CHECKLIST.md` |
| Launch acceptance report | `docs/launch/LAUNCH_ACCEPTANCE_REPORT.md` |
| Env template | `.env.production.example` |
| Vercel config | `vercel.json` (cron + baseline headers) |

## What this stage does *not* claim

- Actual creation of the customer’s Vercel/Supabase projects
- Insertion of real production secrets
- Live payment processing
- Completed go-live sign-off

Those are operational steps executed by the deploying organisation using the guides above.

## Recommended sequence

1. Finish Stage 14 staging QA (`npm run check`, schema invariants, journey tests).
2. Create production Supabase; apply migrations; configure Auth SMTP and redirects.
3. Create Vercel production project; set env from `.env.production.example`.
4. Attach domain + SSL; verify robots/sitemap.
5. Paystack test webhook against production URL if desired; live keys only with approval.
6. Complete `PRODUCTION_CHECKLIST.md`.
7. Sign `LAUNCH_ACCEPTANCE_REPORT.md`.
8. Announce launch; monitor for 72 hours intensively.
