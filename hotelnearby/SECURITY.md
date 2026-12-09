# Security policy — Hotelnearby

## Reporting a vulnerability

Do not publish an exploit, customer data, credentials, or an unpatched vulnerability in a public issue. Contact the Hotelnearby security owner through the private security contact published on the production `/contact` page and include: affected URL/component, impact, reproduction steps, and a safe proof of concept. Redact personal data. We will acknowledge receipt, triage severity, coordinate a fix, and agree a disclosure date. If the production contact route is unavailable, use GitHub's private vulnerability reporting for this repository (if enabled).

## Secrets and key rotation

- Keep `SUPABASE_SERVICE_ROLE_KEY`, `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`, `OPENAI_API_KEY`, `RESEND_API_KEY`, `CRON_SECRET`, and `IP_HASH_SALT` in the hosting provider's encrypted environment settings. Never commit them or prefix them with `NEXT_PUBLIC_`.
- Rotate a suspected or exposed key immediately in its provider dashboard. Update the production and staging secret stores, redeploy, verify the integration, then revoke the old key. For Paystack webhook signing-secret rotation, configure `PAYSTACK_WEBHOOK_SECRET_PREVIOUS` only for the short overlap window, switch to the new `PAYSTACK_WEBHOOK_SECRET`, verify deliveries, then remove the previous secret.
- Supabase service-role rotation must be coordinated with all server environments and scheduled jobs. Keep the old key only during a controlled overlap if Supabase supports it; otherwise rotate, deploy, and verify promptly. Never place a service-role key in client code or CI logs.
- Rotate `IP_HASH_SALT` if compromised. This invalidates existing pseudonymous visitor/rate-limit identifiers; expect existing rate-limit buckets to become unreachable and monitor abuse during the transition.
- Use separate keys/projects for local, staging, disposable database tests, and production. Do not run destructive tests or migrations against production.

## Admin access

- Grant admin access only to a named, trusted operator after verifying identity through an independent channel. Create their account through the normal provider sign-up flow, verify email, then promote the profile role to `admin` using a controlled, audited database operation performed by an existing authorised administrator. Never accept role changes from signup metadata or a browser request.
- Record who approved the change, the account ID, date, and reason in the organisation's private access log. Require MFA at the identity-provider/account level where available.
- To remove access, change the profile role back to `provider` (or suspend the profile) in a controlled database operation, revoke active Supabase sessions, remove any related dashboard/API credentials, and confirm `/admin` redirects on a fresh session.
- Review admin access periodically and immediately after staff departure or suspected compromise. Never share admin credentials.

## Application security controls

The application uses Supabase RLS, server-side role checks, Zod validation, hashed-IP rate limiting, signed Paystack webhooks, sanitized post HTML, restricted storage buckets, security headers, and privacy-scrubbed error monitoring. See `WP17-SECURITY-REPORT.md` for the code review and test limitations.
