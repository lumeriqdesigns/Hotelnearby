# Hotelnearby Stage 8 — Provider Verification & Trust Management

## Implemented against the Stage 7 source

- Reused the existing `verification_records`, `trust_reports`, `trust_disputes` and `trust_audit_events` schema and existing provider/admin trust pages.
- Kept verification separate from subscriptions and listing publication approval.
- Provider submissions now verify that the uploaded object exists in the private `property-verification` bucket under the signed-in provider's RLS permissions.
- Prevented duplicate active submissions for the same property and verification type (submitted/in review).
- Added a provider control to remove an upload before submitting it.
- Added an additive SQL migration that prevents providers from deleting evidence already referenced by a verification record.
- Added a database-triggered trust audit event for each verification submission and status transition; event metadata excludes document contents and identity numbers.
- Existing administrator RPC remains the only route for changing a property's verification state; public property/search pages already render the verified label from `properties.verification_status`.
- Extended unit tests for unsafe evidence object paths.

## Migration

Apply `supabase/migrations/202612010019_stage8_verification_hardening.sql` after the existing migrations 001–018. This migration is additive. Review it in staging before production.

## Operational requirements

- Ensure the `property-verification` Storage bucket is private.
- Configure `SUPABASE_SERVICE_ROLE_KEY` only in server-side deployment secrets; the admin trust page uses it to create short-lived signed evidence URLs after authorization.
- Review evidence links are signed for five minutes in the administrator interface.
- Do not store raw identity numbers, passwords, bank details or document contents in audit metadata or free-text notes.

## Validation status

Source-level checks and archive integrity are run for this package. A full Next.js build, live Supabase migration, RLS integration test and live Storage upload test require project dependencies and credentials and are not claimed as completed.
