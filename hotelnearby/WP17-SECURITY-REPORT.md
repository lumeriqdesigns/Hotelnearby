# WP17 — Security review and test coverage

**Scope:** source archive supplied for WP16, all application routes/actions, Supabase migrations/tests, CI workflow, upload paths, webhook handling, and client-source boundaries. No high-severity finding was identified in this source review; all identified medium-severity findings were addressed in the WP17 source changes. This is a source-level review of the supplied archive, not a live penetration test or proof of the deployed Supabase project's current state.

## Findings and remediation

| Finding | Location | Severity | Fix / status |
|---|---|---:|---|
| No site-wide CSP or consistent security headers were configured. | `next.config.ts`, `middleware.ts` | Medium | **Fixed:** per-request nonce CSP in middleware; `default-src 'self'`, nonce + `strict-dynamic`, no frames/objects, own origin + Supabase + image hosts + Sentry connect endpoints, plus nosniff, strict-origin referrer policy, self-only geolocation, camera/microphone disabled and DENY frame protection. Paystack checkout remains hosted redirect, not iframe. |
| Login had no application-level IP rate limit. | `app/(auth)/login/actions.ts`, `lib/auth/rate-limit-request.ts` | Medium | **Fixed:** Zod login schema and 12 attempts per IP hash per hour, in addition to Supabase Auth's own controls. Forgot-password remains 5/hour; signup 5/hour; resend has its own scope. |
| The first `X-Forwarded-For` value was trusted, allowing a client-prepended spoofed IP to evade IP-based limits behind an append-style proxy. | `lib/privacy.ts` | Medium | **Fixed:** prefer trusted edge `X-Real-IP`, otherwise use the right-most forwarded hop; added spoofing and IPv6 unit cases. Deployment must ensure the hosting proxy overwrites `X-Real-IP` or appends its address to `X-Forwarded-For`. |
| Post HTML sanitizer allowed protocol-relative `//host` links. | `lib/posts/sanitize.ts` | Medium | **Fixed:** URI allowlist rejects protocol-relative URLs; `_blank` links receive `noopener noreferrer nofollow`. HTML remains sanitized server-side; legal Markdown is rendered as React nodes, never injected as HTML. |
| Some server actions used only TypeScript types/manual checks rather than runtime Zod validation. | `app/(auth)/login/actions.ts`, `app/provider/actions.ts`, provider enquiry actions, `app/admin/posts/actions.ts` | Medium | **Fixed:** runtime Zod validation added for login, trial plan, enquiry IDs/status, draft autosave, draft type, and bulk post IDs/status. Admin actions continue to call `requireAdmin()`; provider actions re-read user/profile/ownership server-side. No-argument sign-out/cancel/reactivate actions have no user-supplied payload and re-check or revoke the session/role as appropriate. |
| Authenticated browser APIs did not explicitly reject cross-origin POSTs. | `/api/ai/[feature]`, `/api/chat`, `/api/events` | Medium | **Fixed:** same-origin Origin/Sec-Fetch-Site guard added. The authenticated AI route requires an Origin header. Next.js Server Actions retain the framework's Origin/Host CSRF check. Paystack webhook uses HMAC verification rather than browser CSRF. |
| Public catalogue and authenticated read APIs had no request-rate controls. | `/api/accommodations`, `/api/provider/billing/status`, `/api/ai/quota` | Medium | **Fixed:** public catalogue limited to 60/IP/minute; billing status and AI quota limited to 120/user/minute. |
| Valid Paystack webhooks and secret-protected cron endpoints had no application rate cap; processed webhook rows retained full customer/token payloads. | `/api/webhooks/paystack`, `/api/cron/*`, `lib/paystack/process-webhooks.ts` | Medium | **Fixed:** 120 webhook attempts/IP/10 minutes before body processing plus 1,000 valid signed deliveries/10 minutes globally; cron IP attempts limited to 60/10 minutes plus 20 authorised requests/10 minutes per task; bounded webhook body at 1 MB; event payload replaced with a redaction marker after success or terminal failure. |
| Image upload validation trusted declared MIME type for some server uploads. | `app/provider/listings-actions.ts`, `app/admin/actions.ts` | Medium | **Fixed:** server checks WebP RIFF/WEBP bytes for listing images and JPEG/PNG/WebP magic bytes for town cover uploads, in addition to size and MIME checks. Supabase Storage buckets also declare allowed image MIME types and per-bucket size limits. Browser-canvas uploads for provider logos and post covers are still enforced by bucket RLS, MIME allowlist and size limits. |
| WP2 database security suite existed but was not wired into CI; RLS audit did not query PostgreSQL's table catalog. | `.github/workflows/ci.yml`, `supabase/tests/security.test.ts` | Medium | **Fixed in CI/config:** added a disposable-project CI job and a service-role-only `audit_public_table_rls()` function that queries `pg_catalog.pg_tables`; the database suite asserts every public table has `rowsecurity=true`. Execution requires repository variable `RUN_DISPOSABLE_DB_TESTS=true` and the documented disposable-project secrets. Not run from this environment. |
| Playwright suites were not run in CI. | `.github/workflows/ci.yml`, `playwright.config.ts`, `e2e/wp17-security-flows.spec.ts` | Medium | **Fixed in CI/config:** added a production-build browser job gated by `RUN_NONPROD_E2E=true`, configured for a dedicated non-production Supabase project and fixture accounts. Added browser tests for security headers, real provider registration through first listing creation, visitor enquiry to provider inbox, admin approval to public visibility, and lapsed-subscription listing visibility. Existing suites cover hidden admin URLs and Paystack test-mode flows. Not run from this environment. |
| Some direct service-role consumers lacked their own explicit server-only marker even though the central admin client was already protected. | Privileged route/action and library modules | Low | **Fixed:** explicit `import 'server-only'` added to every direct `createAdminClient` consumer; static source audit passed. |
| Build output was not scanned for server secrets. | `scripts/check-client-secrets.mjs`, `package.json` | Medium | **Fixed in build pipeline:** postbuild scans `.next/static` for configured server-secret values and common Paystack/OpenAI secret prefixes; static audit checks privileged imports and client component source. Actual production build scan not run here. |
| Open-redirect handling already restricted `next` to same-site relative paths, but deeply encoded slash/backslash cases were not covered. | `lib/auth/redirects.ts`, `lib/auth/redirects.test.ts` | Low | **Hardened:** double-decoding checks and control-character rejection added; tests include double-encoded protocol-relative paths. Paystack authorization URLs are separately restricted to HTTPS `paystack.com` hosts. |
| Paystack legacy signature mode has no timestamp. | `lib/paystack/webhook-signature.ts` | Low | **Accepted with mitigation:** preferred timestamped HMAC-SHA512 path has a 5-minute replay window and constant-time comparison; legacy header is accepted only when the preferred header is absent and durable event deduplication prevents duplicate processing. Retire legacy mode after Paystack confirms all deliveries use the timestamped header. |
| No npm dependency lockfile was present in the supplied archive. | repository root / CI | Low | **Not resolved here:** generating `package-lock.json` timed out while the package registry was unavailable. CI currently uses `npm install`; commit a reviewed lockfile and switch CI to `npm ci` when registry access is available. |

## Rate-limit coverage reviewed

| Flow | Control in source | Status |
|---|---|---|
| Provider sign-up | 5 per IP hash/hour + Supabase Auth (100/hour only for loopback CI E2E) | Implemented |
| Login attempts | 12 per IP hash/hour + Supabase Auth (100/hour only for loopback CI E2E to avoid shared-runner collisions) | Added in WP17 |
| Forgot password | 5 per IP hash/hour; neutral response for valid email formats | Implemented |
| Email resend | Dedicated IP-hash scope | Implemented |
| Enquiry | 5 per IP hash/hour | Implemented |
| Contact | 5 per IP hash/hour | Implemented |
| Chat | 30 per IP hash/10 minutes + 5 first-message attempts/10 minutes | Implemented |
| AI | 12 per authenticated user/minute, plus plan quota and monthly budget guard | Implemented in WP14/WP17 |
| Listing events | 120 per IP hash/10 minutes and per authenticated user | Implemented |
| Public catalogue GET | 60 per IP hash/minute | Added in WP17 |
| Authenticated billing status / AI quota GET | 120 per user/minute | Added in WP17 |
| Auth callback GET | 60 per IP hash/minute | Added in WP17 |
| Provider onboarding | 20 per IP hash and 20 per user/hour | Implemented |
| Listing writes | 60 per user/10 minutes | Implemented |
| Paystack checkout | 5 per user/minute | Implemented |
| Cron | IP cap 60/10m + secret bearer authorization + 20 per task per 10 minutes | Protected and rate limited |
| Paystack webhook | HMAC signature, 120/IP/10m attempt cap, bounded 1 MB body, 1,000 valid signed requests/10 minutes globally, and event dedupe | Protected and rate limited; payload redacted after success or terminal failure |

All limiter identifiers are hashed IPs or `user:<uuid>`; raw IPs are not stored. Rate limits fail closed when the database limiter cannot be reached.

## RLS proof

The migration `supabase/migrations/20261209000019_wp17_security_rls_audit.sql` enables RLS on every existing ordinary table in `public` that lacks it, then exposes a service-role-only catalog audit backed by `pg_catalog.pg_tables`. The WP2 suite now queries this function and fails if any table reports `rowsecurity=false`.

**Live proof status:** the migration was not applied to a Supabase project here, and the catalog query was not executed. Run the disposable database CI job or apply the migration to staging and inspect `select tablename, rowsecurity from pg_catalog.pg_tables where schemaname='public' order by tablename;`. Do not run destructive WP2 tests against production.

## CSRF, enumeration, redirects, sanitization and webhooks

- Next.js Server Actions enforce same-origin Origin/Host validation by default; no permissive `allowedOrigins` override was added. Browser POST APIs now check request origin explicitly.
- Signup duplicate-email and forgot-password responses are neutral. Login uses the same credential-failure text for unknown users and wrong passwords; the existing Playwright timing comparison remains in place.
- Auth redirects use `safeNextPath`; Paystack return URLs are validated against HTTPS Paystack domains.
- Admin post HTML is sanitized on the server. Unsafe tags/attributes and protocol-relative links are removed. Legal Markdown is rendered as React elements, not HTML injection.
- Webhook signatures are checked against the raw request bytes before JSON parsing or writes; HMAC comparison is timing-safe. The webhook has a 1 MB cap, durable dedupe key and retryable processing state.

## CI setup required

Set repository variables:

- `RUN_DISPOSABLE_DB_TESTS=true` to enable the database job.
- `RUN_NONPROD_E2E=true` to enable the browser job.

Configure the corresponding repository secrets using a **dedicated disposable/staging Supabase project**, never production:

- DB job: `SUPABASE_TEST_DB_URL`, `SUPABASE_TEST_URL`, `SUPABASE_TEST_ANON_KEY`, `SUPABASE_TEST_SERVICE_ROLE_KEY`, `SUPABASE_TEST_PROJECT_REF`, `SUPABASE_PRODUCTION_PROJECT_REF`.
- Browser job: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL` (must be included in the Supabase Auth redirect allowlist), `SUPABASE_SERVICE_ROLE_KEY`, `IP_HASH_SALT`, `E2E_PROVIDER_EMAIL`, `E2E_PROVIDER_PASSWORD`, `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`. Add `E2E_LISTING_SLUG`, `E2E_PENDING_LISTING_ID`, `E2E_PENDING_LISTING_SLUG`, `E2E_PENDING_LISTING_TITLE`, and `E2E_LAPSED_LISTING_SLUG` to enable their respective lifecycle flows. Add Paystack test references and `E2E_PAYSTACK_RUN=true` to exercise test-mode billing.

The DB job verifies both the API project ref and the direct DB host/project-scoped pooler username against the non-production project ref **before** applying migrations; it refuses to proceed if it cannot prove the target. The CI workflow deliberately fails if an enabled job is missing required secrets. Keep test users and fixture listings isolated from production. The browser job's provider-first-listing test signs up through the real registration form, confirms only its unique disposable test identity through the Supabase admin API, completes onboarding, starts a trial, creates a listing, and cleans up the user/trial claim.

## Validation actually performed here

- Static privileged-client/source audit: **passed**, 314 source files inspected.
- TypeScript/TSX syntax transpilation: **passed**, 302 source files, zero syntax diagnostics.
- Package JSON and CI workflow YAML parsing: **passed**.
- Disposable DB target guard: **passed** for a project-scoped pooler URL and **rejected** a production project reference.
- JavaScript syntax checks for the new security scripts: **passed**.
- Vitest coverage added for admin-role authorization, request-origin and bounded-body guards, rate-limit policy, IP spoofing, Markdown escaping, post HTML sanitization, webhook payload redaction, and safe redirects. Tests are present but were not executed here.
- Source-level review of all migration `CREATE TABLE` statements against RLS enablement: all existing public tables have explicit enablement; the WP17 migration adds a catalog-wide catch-up and runtime assertion.
- Full dependency installation, ESLint, semantic TypeScript typecheck, Vitest, production build, browser bundle secret scan, live database suite, Playwright, and deployed CSP verification: **not run** in this environment (dependencies/credentials and a disposable deployed target are not available). CI is wired to run them once configured.

## Remaining operational tasks

1. Configure the repository variables/secrets above and run the two gated CI jobs against non-production infrastructure.
2. Apply WP17 migration `20261209000019_wp17_security_rls_audit.sql` to staging and capture the `pg_tables` result.
3. Confirm production CSP in browser DevTools with all page flows and Supabase Realtime, Sentry and hosted Paystack redirects; tune only from observed blocked-resource reports.
4. Retire the legacy Paystack webhook signature header after migration is confirmed.
