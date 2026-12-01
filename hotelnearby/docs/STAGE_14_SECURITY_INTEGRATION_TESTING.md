# Hotelnearby Stage 14 — Security, Integration & Comprehensive Testing

## Release candidate status

This package is the **Stage 14 release candidate** built on Stage 13. It includes security review findings, integration test plans, automated test coverage notes, hardening changes, and explicit residual risks.

**Important:** Full end-to-end execution against a live Supabase project, Paystack test mode, and OpenAI was **not** completed in this packaging environment (npm registry intermittent; no project credentials). CI scripts remain the authority for green builds on a configured machine.

---

## 1. Authentication & authorisation review

| Area | Finding | Status |
|------|---------|--------|
| Visitor registration / login | Supabase Auth + profiles; no public admin signup | Pass (design) |
| Provider registration / org setup | Provider memberships + RLS | Pass (design) |
| Password recovery | Supabase recovery flows | Pass (design) |
| Team invitations | Tokenised invite accept route; email must match | Pass (design) |
| Administrator access | `requirePlatformRoles(["administrator"])` on `/admin` + actions | Pass (design) |
| Role restrictions | Profiles role + staff permission grants; RLS helpers | Pass (design) |
| Session management | `@supabase/ssr` server/browser clients | Pass (design) |
| Suspended accounts | `account_status` blocks auth context | Pass (design) |

**Residual risk:** Live session refresh edge cases should be validated in staging browsers.

---

## 2. Database security review

| Control | Finding | Status |
|---------|---------|--------|
| RLS | Enabled on core tables; public access via views/RPCs only | Pass (design) |
| Storage | Private verification bucket; journal-images public-read with staff upload path scoping | Pass (design) |
| SECURITY DEFINER functions | Fixed `search_path`; narrow grants | Pass (design) |
| SQL injection | Queries via Supabase client parameterisation; zod on API bodies | Pass (design) |
| Public data exposure | Approval/active gates on property RPCs; thin pages noindex | Pass (design) |
| Org ownership | Membership checks on provider mutations | Pass (design) |
| Admin permissions | Admin-only RPCs (`admin_platform_overview`, `set_platform_setting`) | Pass (design) |
| Schema invariants | `supabase/tests/schema_invariants.sql` (billing, no booking tables, etc.) | Ready to run on dev DB |

**No booking/reservation/availability tables** — commercial boundary enforced in schema tests.

---

## 3. Paystack integration review

| Scenario | Implementation | Status |
|----------|----------------|--------|
| Test vs live mode | Mode/key prefix checks; live blocked outside production | Pass (design) |
| Checkout init | Server-side initialize with secret key | Pass (design) |
| Payment verify | Server verify endpoint + amount checks | Pass (design) |
| Webhooks | HMAC signature (modern + legacy); 5-minute skew | Pass (design) |
| Duplicate webhooks | `webhook_events` dedupe key unique; replay-safe processing | Pass (design) |
| Failed payments | Status transitions + grace/retry settings | Pass (design) |
| Refunds | Admin refund routes; amount constraints in DB | Pass (design) |
| Renewal / cancel | Cron bearer `CRON_SECRET`; auto-renew + grace | Pass (design) |

**Test instruction:** Use Paystack **test** keys only. Do not enable `PAYSTACK_MODE=live` until launch approval.

---

## 4. OpenAI / AI Listing Guide review

| Control | Finding | Status |
|---------|---------|--------|
| API key | Server-only `OPENAI_API_KEY` via `getServerEnv()` | Pass (design) |
| Usage limits | `ai_listing_usage` + plan features | Pass (design) |
| Provider-invented facts | Prompts/docs require provider confirmation; drafts stay unpublished | Pass (design) |
| Error handling | Route returns safe messages without leaking keys | Pass (design) |

---

## 5–7. Journey test plans (manual / staging)

### Visitor
Homepage → Search → Results → Property detail → Save → Compare (≤4) → Enquiry / WhatsApp / phone → My travel history

### Provider
Register → Organisation → Create property → Submit → Admin approve → Subscribe (test Paystack) → Dashboard manage listings, enquiries, billing

### Administrator
Login → Property moderation → Trust/verification → Billing config → Promotions → Journal/Events → Reports → Settings → Audit log

---

## 8. Automated testing

| Suite | Command | Packaging environment |
|-------|---------|------------------------|
| Unit (Vitest) | `npm test` | Not executed (npm registry 502) |
| Lint | `npm run lint` | Not executed |
| Typecheck | `npm run typecheck` | Not executed |
| Production build | `npm run build` | Not executed |
| CI workflow | `.github/workflows/ci.yml` | Present |
| Schema invariants | `supabase/tests/schema_invariants.sql` | Present; run on dev DB |
| E2E | `tests/e2e/` placeholder | Expand with Playwright in staging |

**New Stage 14 unit tests**
- `tests/unit/security-paystack.test.ts` — signature material & robots path regression
- `tests/unit/security-authz.test.ts` — journal publish gates & comparison limit

---

## 9. Hardening delivered in Stage 14

- Baseline **Content-Security-Policy** header (with documented residual `unsafe-inline`/`unsafe-eval` for Next bootstrap)
- Security-focused unit tests
- This security & integration report
- Release candidate packaging

---

## Defect log (known residual — not blocking package)

1. npm install may fail on restricted networks — use CI or mirrored registry.
2. CSP still allows `'unsafe-inline'` / `'unsafe-eval'` until nonce pipeline lands.
3. Playwright e2e scenarios not authored for full journeys.
4. Live RLS penetration testing requires a dedicated staging project.
5. Image domains beyond configured `remotePatterns` need explicit allowlisting.

---

## Sign-off checklist before production

- [ ] `npm run check` and `npm run build` green
- [ ] Migrations 001→023 applied on staging; schema_invariants.sql passes
- [ ] Paystack **test** end-to-end: checkout, webhook, renew, refund
- [ ] OpenAI key scoped; usage limits verified
- [ ] Admin, provider, visitor journeys signed off on mobile + desktop
- [ ] Search Console / Bing verification tokens set
- [ ] `PAYSTACK_MODE=live` only after written approval
- [ ] Secrets only in deployment env — never in client bundles

## Validation status

Source-level security review and test artefacts are included. Full automated and live integration results require a configured development environment and are **not** claimed as executed in this archive.

### Promotion analytics hardening (follow-up)
- Service-role removed from public impression/click routes.
- DB RPC + in-process rate limits added (`202612010024_harden_promotion_analytics.sql`).
