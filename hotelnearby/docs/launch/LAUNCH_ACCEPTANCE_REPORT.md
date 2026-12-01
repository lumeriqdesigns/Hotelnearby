# Launch acceptance report — Hotelnearby

**Product:** Hotelnearby  
**Stage:** 15 — Production Launch & Deployment Readiness  
**Document status:** Template for sign-off (fill dates/names at launch)

## Scope accepted

Hotelnearby is an accommodation **discovery and contact** platform for Nigeria:

- Visitors search and contact providers directly.
- Providers manage listings, verification, subscriptions, and promotions.
- Administrators moderate content, trust, billing configuration, and editorial.
- **No guest booking checkout, no guest accommodation payments, no payouts to hosts.**

## Build baseline

| Item | Reference |
|------|-----------|
| Source package | `Hotelnearby_Stage15_Production_Launch.zip` |
| Prior QA package | Stage 14 security & integration testing |
| Migrations | Through Stage 12 admin control centre (+ prior stages) |
| Hosting target | Vercel production |
| Data target | Dedicated production Supabase project |

## Acceptance criteria

| # | Criterion | Result (Pass / Fail / N/A) | Evidence |
|---|-----------|----------------------------|----------|
| 1 | Production site serves HTTPS on the canonical domain | _ | |
| 2 | Authentication (signup, login, recovery) works with production SMTP | _ | |
| 3 | Search and property pages show only approved active inventory | _ | |
| 4 | Provider can create and submit a listing | _ | |
| 5 | Admin can approve/reject and the change is visible publicly as designed | _ | |
| 6 | Paystack path verified (test, or live with written approval) | _ | |
| 7 | Webhooks verify signatures and do not double-apply | _ | |
| 8 | robots.txt and sitemap.xml correct for production | _ | |
| 9 | Backups enabled; restore owner named | _ | |
| 10 | Monitoring and on-call path documented | _ | |

## Residual risks accepted

1. CSP still permits limited `unsafe-inline` / `unsafe-eval` until nonce hardening.
2. Full load/performance testing under peak traffic may remain outstanding.
3. Other: ________________________________

## Sign-off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Product owner | | | |
| Engineering lead | | | |
| Operations / admin lead | | | |
| Security reviewer (if required) | | | |

**Go-live decision:** ☐ Go ☐ No-go  

**Production URL:** _______________________  
**Go-live timestamp (WAT):** _______________________  
