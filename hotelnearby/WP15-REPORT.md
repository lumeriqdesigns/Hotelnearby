# WP15 — Hotelnearby public assistant

## Delivered

- Floating assistant bubble is mounted in the public `(site)` layout only; provider, admin and auth layouts do not render it.
- Radix dialog provides accessible labelling, focus management/trapping, Escape close and focus return. Responsive sizing turns it into a bottom sheet on mobile.
- Starter questions, progressive message reveal, typing indicator, API error/retry state and a 500-character composer are included.
- Assistant replies can carry up to five listing cards with cover image, title, town, type and price range. Each card links to the public listing page and has a Contact this hotel action.
- Contact opens an enquiry dialog prefilled with the listing and the visitor's last request. The visitor must still provide their name, phone or email and consent; the existing enquiry server action validates and sends it.
- `POST /api/chat` validates at most eight messages, each no longer than 500 characters; applies a salted-IP-hash limit of 30 requests per ten minutes and a five-request first-message limit per ten minutes; uses an 18-second OpenAI request timeout, a 550-token output cap and `store: false` on every Responses API request; tool-call continuations replay output items in request memory instead of creating stored response threads.
- OpenAI tool definitions are exactly `search_listings` and `get_site_info`. Listing lookup uses the stateless anon-key client and filters to approved, unpaused listings in active towns, then checks provider active access before returning at most five rows.
- `get_site_info` supports only pricing, how_it_works_for_guests, how_to_list_your_hotel, contact, towns_covered and privacy. Prices come from active plans; contact values come from `public_site_settings()`; remaining answers come from `lib/chat/knowledge.ts`.
- No conversation transcript, user message, assistant reply, raw IP or session identifier is written to the database. `chat_usage_daily` stores only a UTC date and aggregate request count. Rate-limit keys contain a salted IP hash, not the raw IP.
- `/admin/legal` now displays the exact privacy disclosure to add before publishing.

## Privacy disclosure for `/admin/legal`

> When you use the Hotelnearby assistant, the messages you send are processed by OpenAI to generate replies; Hotelnearby does not store chat conversations, which remain in your browser tab while it is open.

## Migration

Apply `supabase/migrations/20261209000018_wp15_chat_usage.sql`. It creates an aggregate-only daily count table and a service-role-only increment function. No conversation table is created.

## Validation and remaining staging checks

- TypeScript/TSX transpilation syntax check: passed across the project (no syntax diagnostics).
- Added Vitest coverage for request limits, tool argument allow-lists, allowed information topics, prompt-extraction guardrails, unrelated-topic redirect guidance, and mocked public listing search including an unlisted town.
- Dependency installation, Vitest, full TypeScript typecheck, ESLint, Next.js production build, live OpenAI tool-call tests and live Supabase/RLS tests were not run in this environment because project dependencies and deployment credentials are not installed here.
- Before production, apply the migration to the non-production Supabase project, run `npm install`, `npm test`, `npm run typecheck`, `npm run lint` and `npm run build`, then exercise the three starter searches against real approved listings and verify the unlisted-town, prompt-extraction and unrelated-question cases against the configured OpenAI model.
