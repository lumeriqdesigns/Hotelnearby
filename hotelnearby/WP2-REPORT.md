# Hotelnearby WP2 report

## Execution status

**WP2 is implemented in the repository but is not verified against a live Supabase database.** No database credentials, linked Supabase CLI project, or connected Supabase database tool were available in this workspace. I did not guess a project or apply SQL to an unknown target.

| Work item | Result | Evidence / blocker |
|---|---|---|
| Original migrations 001–008 | Present and unchanged | All eight original SQL files remain in timestamp order. |
| Apply migrations to Supabase | **Not run** | `npm run db:push` stopped with `sh: 1: supabase: not found` (exit 127); there is no linked project ref or CLI session. |
| Migration history in remote database | **Unverified** | No live database connection was available, so `supabase_migrations.schema_migrations`/migration history could not be queried. File presence is not proof of application. |
| Follow-up migration | Added | `20261202000009_storage_photo_limits.sql`; original migrations were not edited. |
| Supabase schema types | **Migration-derived snapshot added; live generation pending** | `lib/supabase/database.types.ts` covers the public tables, enums and RPCs in the migration set. Official CLI generation is configured by `npm run db:types` after linking a non-production project and applying migrations. |
| Browser, server, middleware and admin clients | Updated | All four clients use `Database`; admin client retains `import 'server-only'`. |
| Real-user security suite | Added; **not run** | `supabase/tests/security.test.ts` creates disposable Auth users using the Supabase Admin API and cleans up users, claims, posts, listings, enquiries, outbox rows, storage objects and rate-limit rows. |
| `npm run test:db` | Added; **not run** | Current environment has no installed `vitest`: `sh: 1: vitest: not found` (exit 127). |
| Dependency install | **Blocked** | `npm install --no-audit --no-fund` exceeded the 120-second execution limit; no `node_modules` or lockfile was produced. |
| TypeScript syntax parse | Passed | Global TypeScript parser reported no syntax diagnostics for project TS/TSX files. Full typecheck is blocked by missing dependencies. |

## Migration 009: issue found and fix

Static review of migration 006 found a real quota bypass: the `listing-images` Storage upload policy checked that a provider owned the first folder and had access, but it did not validate the listing ID in the path or count uploaded Storage objects. A provider could therefore upload objects directly without creating `listing_images` rows, bypassing the per-plan photo allowance.

Migration 009:

1. Replaces the combined provider upload policy with separate logo and listing-image upload policies.
2. Requires listing-image paths to follow `listing-images/<provider UUID>/<listing UUID>/<filename>`.
3. Verifies that the listing belongs to the authenticated provider and that the provider has active plan access.
4. Counts Storage objects for that listing and enforces the plan's `photo_limit`.
5. Serializes quota checks with transaction-scoped advisory locks, including the existing listing and photo metadata triggers, to prevent concurrent requests racing past the last slot.

The migration has **not** been applied to the Supabase project and its SQL has not been exercised by PostgreSQL in this environment. It is a proposed follow-up based on static review, not a confirmed remote migration result.

## Security test inventory

Every test below is present in `supabase/tests/security.test.ts`. Results are **NOT RUN** until the dedicated disposable Supabase test project is linked, migrations are applied, and dependencies are installed.

| # | Test | Result |
|---:|---|---|
| 1 | Signup metadata requesting `admin` still creates a `provider` profile | Not run |
| 2 | Provider cannot change own role to admin | Not run |
| 3 | Admin cannot change another user's role through the API | Not run |
| 4 | Provider cannot change own account status | Not run |
| 5 | Admin can change another user's account status | Not run |
| 6 | Anonymous cannot read `profiles` | Not run |
| 7 | Anonymous cannot read `subscriptions` | Not run |
| 8 | Anonymous cannot read `payments` | Not run |
| 9 | Anonymous cannot read `enquiries` | Not run |
| 10 | Anonymous cannot read `listing_events` | Not run |
| 11 | Anonymous cannot read `rate_limits` | Not run |
| 12 | Anonymous cannot read `email_outbox` | Not run |
| 13 | Anonymous cannot read `webhook_events` | Not run |
| 14 | Anonymous cannot read `trial_claims` | Not run |
| 15 | Anonymous cannot read `subscription_secrets` | Not run |
| 16 | Anonymous can read active locations and active plans | Not run |
| 17 | Anonymous can read current legal documents and categories | Not run |
| 18 | Anonymous can read published posts | Not run |
| 19 | Anonymous can call `public_site_settings()` and `early_bird_available()` | Not run |
| 20 | Listing visibility separately checks approved status, unpaused state and active provider access (including expired trial) | Not run |
| 21 | Provider cannot set protected listing fields or move `provider_id` | Not run |
| 22 | Provider without access cannot create a listing or upload a listing photo | Not run |
| 23 | Listed plan listing cap is two | Not run |
| 24 | Featured plan listing cap is ten | Not run |
| 25 | Listed plan Storage photo cap is eight | Not run |
| 26 | Featured plan Storage photo cap is twenty-five | Not run |
| 27 | `listing_images` metadata caps are eight and twenty-five | Not run |
| 28 | Provider cannot upload into another provider's listing folder | Not run |
| 29 | Provider cannot read/update/delete another provider's private listing, photo, enquiry or Storage file listings | Not run |
| 30 | `start_free_trial()` succeeds once and rejects a second claim | Not run |
| 31 | Second account with the same phone cannot claim a trial | Not run |
| 32 | Plus-tag email alias cannot claim another trial | Not run |
| 33 | Trial without a phone number is rejected | Not run |
| 34 | Trial without accepted terms is rejected | Not run |
| 35 | Subscription plan change synchronizes listing rank and Featured flag | Not run |
| 36 | Expired trials/subscriptions expire; `past_due` keeps its five-day grace | Not run |
| 37 | Early-bird end date is set to one year after first payment, not before | Not run |
| 38 | Anonymous enquiry insert for a live listing succeeds, but visitor cannot read it back | Not run |
| 39 | Anonymous enquiry for draft or paused listing is rejected | Not run |
| 40 | Enquiry trigger overwrites forged `provider_id`; consent is required | Not run |
| 41 | New enquiry queues one `new_enquiry` outbox row for the right provider | Not run |
| 42 | `rate_limit_hit()` allows the limit, blocks overflow and resets in a later window | Not run |
| 43 | `rate_limit_hit()` is executable only by service role | Not run |
| 44 | Listed analytics are blocked; Featured analytics are scoped to own listings; admin sees all | Not run |
| 45 | `prune_rate_limits()` and `expire_subscriptions()` are service-role-only | Not run |

## Important interpretation: public Storage buckets

Migration 006 deliberately creates public image buckets so published hotel photos and logos can be displayed without authentication. Supabase public-bucket object retrieval by a known public URL is intentionally public; Storage RLS controls operations such as listing, upload, update and delete, but it does not make a public asset confidential. The integration suite checks cross-provider Storage listing and mutation access. If the requirement means another provider must not be able to download even a published public logo/photo, the buckets must become private and the public website must switch to signed URLs or another controlled image-delivery path. That would be a separate product decision because it changes the existing public-image behavior.

## Safe commands once the project is ready

The `db:push` and `db:types` scripts now require the actual linked ref in `supabase/.temp/project-ref`, an explicit `SUPABASE_PROJECT_REF`, and a different `SUPABASE_PRODUCTION_PROJECT_REF`. They refuse to run if the linked project is production or the refs do not match.

```bash
npx supabase login
npx supabase link --project-ref YOUR_NON_PRODUCTION_PROJECT_REF
export SUPABASE_PROJECT_REF=YOUR_NON_PRODUCTION_PROJECT_REF
export SUPABASE_PRODUCTION_PROJECT_REF=YOUR_PRODUCTION_PROJECT_REF
npm run db:push
npm run db:types
```

Then set the `SUPABASE_TEST_*` variables described in README.md and run:

```bash
npm run test:db
```

Do not use production keys or the production project for `test:db`.
