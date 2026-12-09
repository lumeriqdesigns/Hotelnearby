# WP4 — Authentication completion report

## Implemented

- Provider-only `/register` with client and server Zod validation, full name, business name, Nigerian phone normalization to E.164, email, password and confirmation, live password guide/strength bar, and required Terms/Privacy acknowledgement.
- Registration fetches the current Terms version from `legal_documents` and passes `full_name`, `business_name`, normalized `phone`, `terms_accepted`, and `terms_version` in Supabase Auth metadata. The existing auth trigger creates the `profiles` row as `provider`; this step does not insert into `providers`.
- Signup is rate-limited to 5 attempts per IP hash per hour through `rate_limit_hit`. Duplicate-email responses take the same neutral check-email redirect as new addresses; other transient failures show a generic service error.
- `/forgot-password` uses `resetPasswordForEmail` with the PKCE callback URL and is rate-limited. Valid requests and rate-limited requests use the same neutral response.
- `/reset-password` requires both a verified Supabase session and a short-lived, HttpOnly, signed recovery cookie bound to both that user ID and the exact access token created by the recovery exchange. New password fields use `PasswordInput showGuide`. On success it updates the password, signs out all sessions, clears the recovery cookie, and redirects to `/login?reason=password-updated`.
- `/auth/callback` exchanges the PKCE code, rejects invalid/used links, checks account status, sets the recovery marker only for a recovery callback, and applies the role-aware safe-next redirect.
- Expired/used links render `/auth/link-expired`, which offers fresh password reset and email confirmation forms.
- Login credential failures use one generic message for unknown email, wrong password, and unconfirmed email. A rate-limited confirmation resend form appears after credential failure and always returns neutral copy.
- Global sign-out server action redirects to `/login?reason=signed-out`. `UserMenu` is wired into the public navbar and shared admin/provider dashboard layouts.
- Existing middleware role checks and DB role guard remain the security authority. `safeNextPath` now rejects encoded slash/backslash bypasses as well as external and role-crossing destinations.
- Added Playwright coverage for alternate login URLs, signed-out admin routing, provider/admin routing, unsafe `next`, credential-error equivalence/timing, suspended accounts, global sign-out, browser REST role escalation, recovery-route gating and invalid callback links.

## Security notes

- No service-role key is imported into client components.
- IP addresses are hashed using the existing `ipHash` helper; raw IPs are not stored. Development falls back to a loopback address only when no proxy IP header exists; production fails closed.
- No `providers` row is created during signup; onboarding remains WP5.
- The login UI does not reveal whether an email exists. Confirmation resend is phrased conditionally and returns the same neutral result.
- The password-recovery cookie is HMAC-signed with `IP_HASH_SALT`, expires 15 minutes after the valid PKCE exchange, is HttpOnly/SameSite=Lax, and is bound to the authenticated user ID and exact access token.

## Verification status

- TypeScript/TSX parser: passed for all 104 source files.
- Pure redirect smoke test: passed 17 assertions for the seven blocked paths, role fallbacks, unsafe URL forms and allowed local paths.
- `npm install --no-audit --no-fund`: timed out again; no `node_modules` or lockfile was produced.

This environment has no configured Supabase URL/anon/service-role credentials or non-production Auth users. Dependency installation timed out; Playwright and Next.js dependencies are therefore not available for live execution. `npm run lint` reports `eslint: not found`; `npm run typecheck` is blocked by missing Next.js/React/Supabase packages; `npm run build` reports `next: not found`; `npm run test` reports `vitest: not found`; and `npm run test:e2e` resolves to the system Python Playwright CLI, which does not support the Node `playwright test` command. Manual end-to-end testing was not possible in this environment. Do not interpret the Playwright cases below as passed.

| Requested check | Result | Notes |
|---|---|---|
| `/admin-login` → `/login` | Test added; not run | Middleware matcher covers path. |
| `/admin/login` → `/login` | Test added; not run | Middleware matcher covers path. |
| `/login/admin` → `/login` | Test added; not run | Middleware matcher covers path. |
| `/signin` → `/login` | Test added; not run | Middleware matcher covers path. |
| `/sign-in` → `/login` | Test added; not run | Middleware matcher covers path. |
| `/administrator` → `/login` | Test added; not run | Middleware matcher covers path. |
| `/wp-admin` → `/login` | Test added; not run | Middleware matcher covers path. |
| Signed-out `/admin` → `/login`, no `next` | Test added; not run | Middleware explicitly omits `next` for admin paths. |
| Provider `/admin` → `/login` → `/provider` | Test added; not run | Requires `E2E_PROVIDER_EMAIL/PASSWORD`. |
| Admin `/login` → `/admin` | Test added; not run | Requires `E2E_ADMIN_EMAIL/PASSWORD`. |
| Admin `/provider` → `/admin` | Test added; not run | Requires `E2E_ADMIN_EMAIL/PASSWORD`. |
| Unsafe `//evil.com` ignored | Test added; not run | Pure unit coverage added. |
| Unsafe `https://evil.com` ignored | Test added; not run | Pure unit coverage added. |
| Unsafe `/\\evil.com` ignored | Test added; not run | Pure unit coverage added. |
| Wrong password vs unknown email same message | Test added; not run | Test allows a 2.5s timing difference; requires Supabase. |
| Suspended user signed out and sees inactive message | Test added; not run | Requires `E2E_SUSPENDED_EMAIL/PASSWORD` for a suspended test account. |
| Provider cannot change role through browser REST | Test added; not run | Depends on existing DB trigger/RLS; WP2 DB test also covers this. |
| Register, terms metadata and email confirmation | Not run | Requires non-production Supabase and email testing. |
| Forgot/reset password end-to-end | Not run | Requires non-production Supabase email flow and recovery template. |
| Global sign-out | Test added; not run | Requires a confirmed provider test account and browser session. |
| `/reset-password` without recovery session | Test added; not run | Must redirect to `/auth/link-expired`. |
| `/auth/callback` without a code | Test added; not run | Must show the friendly expired-link page. |

## Required non-production test setup

Set `E2E_PROVIDER_EMAIL`, `E2E_PROVIDER_PASSWORD`, `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, and (optionally) `E2E_SUSPENDED_EMAIL` / `E2E_SUSPENDED_PASSWORD` in the local environment. These must be dedicated non-production users. Keep `.env.local` out of Git and never paste secrets into chat. Ensure the Supabase Auth email templates send recovery links to `/auth/callback` and preserve `type=recovery` and `next=/reset-password` query parameters.

Run `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test`, and `npm run test:e2e` after dependencies and non-production environment variables are configured.
