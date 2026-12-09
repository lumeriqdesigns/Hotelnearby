# WP14 — AI across Hotelnearby

## Implemented in this package

### Server foundation
- Added the official OpenAI TypeScript SDK and a server-only `lib/ai/client.ts` exposing `runAI({ userId, feature, system, user, maxOutputTokens })`.
- Uses the Responses API and reads the model from `OPENAI_MODEL`; `.env.example` defaults to `gpt-6.2-sol`.
- Requires a signed-in active profile, checks role/feature access, applies the existing service-role-backed rate limiter, checks `ai_quota_remaining`, and estimates monthly site spend from `ai_usage` token totals before calling OpenAI.
- Applies per-feature input limits, output-token caps, a 15-second timeout and no SDK retries.
- User content is JSON-delimited in the user input. It is never interpolated into the system/instructions prompt.
- Successful requests record user, feature, model, input/output tokens and latency only. Prompt and completion content are not stored.
- Added feature-specific Zod validation and `/api/ai/[feature]` plus `/api/ai/quota` routes.

### Prompt library
- Added one prompt module per provider/admin feature, with shared voice and untrusted-content rules.
- All prompts prohibit inventing facilities, prices, awards, distances, ratings, availability or unsupported claims.

### Reusable UI and provider features
- Added `components/ai/AIAssist.tsx` with suggestion, regenerate, edit, accept, discard and remaining-use display.
- Connected provider listing description writing, improve-my-text, title/amenity suggestions restricted to the fixed amenity list, listing quality checks, house-rule wording and room-type wording.
- Added `house_rules` and `room_types` fields to provider listing editing, admin editing and public accommodation details.
- Connected enquiry reply drafting with mandatory `[YOUR PRICE]` and `[AVAILABLE DATES]` placeholders. It never sends the reply.

### Admin features
- Connected post outline, draft, polish, excerpt, SEO, tags and claims-to-double-check controls in the WP13 editor.
- Added AI listing quality flags to the admin review screen. Flags are advisory only; approval remains a human decision.

## Deliberately pending user approval

The reported-bad-suggestion feature is not included yet. Before adding its table, the user was asked to approve the proposed `ai_suggestion_reports` schema. No report table, report endpoint or report button is added in this archive.

Proposed fields: generated UUID, anonymised feature identifier, optional short reason, timestamp. No prompts, AI outputs, names, email addresses, phone numbers or raw IP addresses.

## Database migration

`supabase/migrations/20261209000017_wp14_ai_fields.sql` adds `listings.house_rules`, `listings.room_types`, and `ai_usage.latency_ms`. It does not create the pending feedback-report table.

## OpenAI documentation checked

- TypeScript SDK and Responses API quickstart: https://developers.openai.com/api/docs/quickstart
- Responses API reference: https://developers.openai.com/api/reference/resources/responses/methods/create
- Official Node SDK timeout and retry configuration: https://github.com/openai/openai-node/blob/main/README.md
- Published API token pricing: https://developers.openai.com/api/docs/pricing

## Environment

Set these server-side values in `.env.local` / deployment environment:

```dotenv
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-6.2-sol
AI_MONTHLY_BUDGET_CAP=50
```

`AI_MONTHLY_BUDGET_CAP` is an estimated USD cap. Pricing estimates use the current published model rates for known models and a conservative fallback for other model IDs. Revisit the rate map if `OPENAI_MODEL` changes to a model with different pricing.

## Validation

- TypeScript/TSX syntax transpilation: 251 source files, zero syntax diagnostics.
- `npm install` was attempted but timed out because the package registry was not reachable from this environment.
- Full typecheck, ESLint, Vitest, Next.js production build, Playwright and live OpenAI/Supabase tests were therefore not run.
- No remote Supabase migration was applied and no OpenAI API request was made.

## Deployment steps

1. Install dependencies with `npm install`.
2. Configure `OPENAI_API_KEY`, `OPENAI_MODEL` and `AI_MONTHLY_BUDGET_CAP` in the server environment.
3. Apply migrations in order, including `20261209000017_wp14_ai_fields.sql`.
4. Regenerate Supabase database types with `npm run db:types`.
5. Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`.
6. Test with disposable provider/admin accounts and a low AI budget cap before enabling AI in production.
