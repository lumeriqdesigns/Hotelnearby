# Final production launch checklist

Complete every item before announcing production availability.

## A. Infrastructure

- [ ] Production Vercel project created; `main` deploys successfully
- [ ] Production Supabase project created (separate from staging)
- [ ] All migrations applied in order on production
- [ ] Schema invariants validated on staging; production migration reviewed
- [ ] Database backups / PITR enabled
- [ ] Custom domain attached; SSL status **Valid**
- [ ] Canonical host chosen; alternate host redirects
- [ ] `NEXT_PUBLIC_APP_ENV=production`
- [ ] `NEXT_PUBLIC_SITE_URL` matches the public HTTPS origin
- [ ] Server secrets set only in Vercel (no secrets in git)

## B. Authentication

- [ ] Supabase Site URL + redirect allow-list includes production callbacks
- [ ] SMTP configured; signup confirmation tested
- [ ] Password recovery tested
- [ ] First administrator account bootstrapped out-of-band
- [ ] Provider registration + organisation creation tested
- [ ] Team invitation accept path tested
- [ ] Suspended user cannot access privileged routes

## C. Product surfaces

- [ ] Homepage loads; primary CTAs work on mobile and desktop
- [ ] Search returns approved active properties only
- [ ] Property detail: gallery, contact links, enquiry, save, share
- [ ] Compare limited to four properties
- [ ] Provider dashboard: listings, enquiries, billing pages load
- [ ] Admin overview shows live counts (not invented zeros)
- [ ] Property moderation actions work and audit
- [ ] Travel Journal publish + public article render
- [ ] Events list/detail; submissions moderated
- [ ] Destinations published pages render

## D. Payments (live only with approval)

- [ ] Paystack live keys configured **after** written approval
- [ ] Webhook URL reachable and signature-verified
- [ ] Test transaction in live mode with small amount (company card policy)
- [ ] Subscription activates only after server verification
- [ ] Refund path understood by ops/finance
- [ ] Cron secret set; billing cron authorized

## E. SEO & content

- [ ] `/robots.txt` allows public content; disallows private areas
- [ ] `/sitemap.xml` lists only index-worthy URLs
- [ ] Google Search Console property verified
- [ ] Bing Webmaster Tools verified (optional)
- [ ] Terms, Privacy, Contact, FAQ content reviewed by legal/ops
- [ ] Support WhatsApp number correct

## F. Monitoring

- [ ] Error monitoring (Sentry or equivalent) receiving events
- [ ] Uptime check configured
- [ ] Paystack + webhook failure watch agreed
- [ ] On-call contact documented

## G. Go / No-go

- [ ] Stage 14 security residual risks accepted or mitigated
- [ ] Rollback plan: previous Vercel deployment + DB restore contact
- [ ] Launch acceptance report signed (`LAUNCH_ACCEPTANCE_REPORT.md`)
