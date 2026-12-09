-- Moves the 3 existing hard-coded blog posts into the database.
-- Run AFTER schema.sql. Safe to run twice.

insert into public.posts
  (slug, title, excerpt, short_answer, body, category_id, post_type, status, published_at, meta_description, related_tools)
values
(
  'jamb-cutoff-updates-2026',
  'JAMB cut-off guides for 2026: how to read them',
  'Why school cut-offs change, merit vs catchment, and how to use our university pages.',
  'School-published cut-offs are set by each university after screening and are not the same as the JAMB national minimum. Treat them as planning guides and always confirm on the school portal and JAMB CAPS.',
  $body$Every admission year, universities publish **departmental cut-off marks** after screening. These are different from the national JAMB minimum.

On Numvera Naija, each university page shows an **illustrative UTME guide** and sample course targets. Always confirm on the school portal and JAMB CAPS.

Tip: compare two schools with the same scores using the [compare tool](/tools/compare-universities).
$body$,
  (select id from public.categories where slug = 'jamb-admission'),
  'article', 'published', '2026-09-20T08:00:00+01:00',
  'School-published cut-offs are not the same as JAMB national minimum. Use them as planning guides.',
  array['jamb-calculator','compare-universities','minimum-score-checker']
),
(
  'petrol-price-planning',
  'Plan inter-state trips when petrol prices move',
  'Use the fuel calculator with current pump prices across Lagos, Abuja, PH and the North.',
  'Pump prices change often but distances stay roughly the same, so update only the price per litre in the fuel calculator to re-estimate any inter-state trip.',
  $body$Our [fuel calculator](/tools/fuel-calculator) includes 90+ interstate routes across SW, SS, SE, NC, NW and NE. Enter your car's km per litre and today's pump price.

Round-trip mode doubles distance. Split by passengers if you are sharing cost.
$body$,
  (select id from public.categories where slug = 'everyday'),
  'article', 'published', '2026-09-18T08:00:00+01:00',
  'Pump prices change often. Distance stays roughly the same. Update price per litre only.',
  array['fuel-calculator']
),
(
  'how-to-use-aggregate-calculator',
  '50:50 vs 40:60 vs 50-30-20: which aggregate model?',
  'A plain guide to the three formulas Nigerian universities use most often.',
  'The three common JAMB aggregate models are 50:50, 40:60 (Post-UTME weighs more) and 50-30-20 (includes O''Level). All produce a score out of 100 used to rank candidates.',
  $body$**50:50**: JAMB ÷ 8 + Post-UTME ÷ 2. **40:60**: Post-UTME weighs more. **50-30-20**: includes O'Level in the number.

Open the [JAMB aggregate calculator](/tools/jamb-calculator) and switch models, or open a school specific page for 100+ universities.

Read the longer guide: [How JAMB aggregate is calculated](/blog/jamb-aggregate-explained).
$body$,
  (select id from public.categories where slug = 'jamb-admission'),
  'article', 'published', '2026-09-15T08:00:00+01:00',
  'Three common weightings, one goal: a score out of 100 for ranking.',
  array['jamb-calculator','compare-universities']
)
on conflict (slug) do nothing;
