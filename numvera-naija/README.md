# Numvera Naija

Free, Nigeria-first online calculators: Salary & PAYE, CGPA (multi-scale), NYSC allowance, fuel cost, loans, percentages and age.

## Stack

- Next.js 15 (App Router)
- React 19
- Tailwind CSS
- TypeScript
- lucide-react icons

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Build

```bash
npm run build
```

Vercel-ready. No database or API keys required for V1.

## Tools

| Tool | Path |
|------|------|
| Salary & PAYE | `/tools/salary-calculator` |
| CGPA (5/4/7 point) | `/tools/cgpa-calculator` |
| Loan | `/tools/loan-calculator` |
| NYSC Allowance | `/tools/nysc-calculator` |
| Fuel Cost | `/tools/fuel-calculator` |
| Percentage & Profit | `/tools/percentage-calculator` |
| Age | `/tools/age-calculator` |

## Notes

- Salary uses a simplified CRA + progressive PAYE model for education only.
- CGPA class bands follow common practice; institutions may differ.
- NYSC allowance default is illustrative — update when official rates change.
- Fuel prices and route distances are approximate.
- Analytics can be added later via `NEXT_PUBLIC_GA_ID`.


## Image loading (Next.js)

- Use `next/image` or `components/OptimizedImage.tsx` for all photos.
- Put static files in `/public` (e.g. `/public/og.png`, `/public/tools/hero.webp`).
- Set `priority` only on the main above-the-fold image (usually homepage hero).
- Always pass `sizes` for responsive layout so the browser downloads the right width.
- Remote images: add the host to `images.remotePatterns` in `next.config.ts`.
- Prefer WebP/AVIF sources when exporting assets; Next will negotiate format when possible.

---

## Blog and admin setup (Supabase)

1. **Create a Supabase project** at supabase.com (free tier is fine).
2. **Run the schema.** SQL Editor → New query → paste `supabase/schema.sql` → Run. This creates the tables, security rules, the `blog-images` storage bucket and 5 starter categories.
3. **Move the 3 existing posts into the database.** Paste and run `supabase/seed-legacy-posts.sql`. (The old hard-coded post pages were removed, so run this or those 3 URLs will 404.)
4. **Create your admin login.** Authentication → Users → Add user (email + password). Then in Authentication → Sign In / Providers, turn **off** "Allow new users to sign up".
5. **Allow your email to manage the blog.** SQL Editor:
   ```sql
   insert into public.admin_users (email) values ('you@example.com');
   ```
6. **Add environment variables** (copy `.env.example` to `.env.local`, and add the same two values in Vercel → Project → Settings → Environment Variables):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
7. `npm install`, `npm run dev`, then open `/admin`.

### How it works
- Posts are written in Markdown. Draft / Published / Scheduled status. A scheduled post goes live by itself once its time passes.
- Public pages refresh within 5 minutes, and immediately when you save from the admin.
- Images upload to Supabase Storage, are resized to 1600px and converted to WebP in the browser.
- Every save stores a revision (latest 30 kept per post).
- Only emails in `admin_users` can write. The database enforces this, not just the UI.

### AI writing assistant (OpenAI)
1. Create an API key at platform.openai.com (add a small credit balance under Billing).
2. Add `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`, default `gpt-6.2-sol`) to `.env.local` and to Vercel → Settings → Environment Variables. Redeploy.
3. In any post editor, open **AI assistant**: create an outline, write a draft, rewrite selected text, write a section, continue writing, or generate SEO fields.
- The key stays on the server. Only signed-in admins can call the assistant.
- Paste verified facts under **Source notes**. The assistant is told to use only those and to write `[VERIFY: …]` where it lacks a fact. Posts with `[VERIFY` markers cannot be published.
- Long drafts stream in. On Vercel's free plan a function can run for 60 seconds, so use 600 to 1,000 word drafts and "Continue writing" for the rest.

### Homepage, SEO tools and AI visibility
- The homepage is a static server page (refreshes every 5 minutes) with a small client-side search. "Latest updates" appears automatically once a post is published.
- The post editor has an **SEO and AI visibility** score panel. It is advisory only.
- `/blog/rss.xml` (RSS), `/llms.txt` (a map of the site for AI assistants) and `/robots.txt` (explicitly allows search and AI crawlers) are generated automatically. To block an AI crawler, remove its name from `AI_CRAWLERS` in `app/robots.ts`.
- **Custom domain:** when you have one, set `NEXT_PUBLIC_SITE_URL` in Vercel (e.g. `https://www.yourdomain.com`) and redeploy. Canonical URLs, the sitemap, robots, RSS and llms.txt all follow it.

### Guides now live in the blog
The six guides are blog posts of type **Guide**. `/guides` stays as a hub page that lists them, and every old `/guides/<name>` address permanently redirects (308) to `/blog/<name>`.

**Order matters when you deploy:**
1. Run `supabase/schema.sql`, then `supabase/seed-legacy-posts.sql`, then `supabase/seed-guides.sql` in the Supabase SQL editor.
2. Only then deploy this code. If you deploy first, the redirected guide addresses will show "not found" until the seed has run.

The PAYE guide was rewritten for the 2026 Nigeria Tax Act (CRA removed, ₦800,000 at 0%, new bands, rent relief). Review it against your salary calculator before promoting it.
