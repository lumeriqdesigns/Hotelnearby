-- WP13: editorial features and initial editorial drafts.
alter table public.posts add column if not exists is_featured boolean not null default false;
alter table public.posts add column if not exists author_name text;
create index if not exists posts_featured_feed_idx on public.posts(type, is_featured desc, published_at desc) where status = 'published';

-- WP13: initial editorial drafts. These are intentionally incomplete outlines.
-- No local attractions, venue names, prices, travel times or other town facts are asserted.
with seeds(type,title,slug,excerpt,body,category_slug,town_slug,tags) as (
  values
  ('blog'::public.post_type,'Where to stay in Ilorin','where-to-stay-in-ilorin',
   'A practical guide to choosing accommodation in Ilorin. Complete this guide with verified property and neighbourhood information.',
   '<h2>Start with your reason for visiting</h2><p>[WRITE ME] Add verified visitor needs and the kinds of stays that may suit them.</p><h2>Areas and location considerations</h2><p>[WRITE ME] Add only verified area names, distances and practical location details.</p><h2>Types of accommodation</h2><p>[WRITE ME] Describe verified hotel, guesthouse, lodge or apartment options without unsupported claims.</p><h2>What to compare before choosing</h2><ul><li>[WRITE ME] Verify room features and facilities.</li><li>[WRITE ME] Verify rates, fees and payment terms directly with properties.</li><li>[WRITE ME] Verify check-in, parking and accessibility details.</li></ul><h2>Questions to ask before booking</h2><p>[WRITE ME] Add a concise checklist of questions for the property.</p><h2>Browse places to stay in Ilorin</h2><p>[WRITE ME] Add a factual closing note and link to live Hotelnearby listings.</p>',
   'where-to-stay','ilorin',array['Ilorin','where to stay','accommodation']),
  ('blog'::public.post_type,'Where to stay in Offa','where-to-stay-in-offa',
   'A practical guide to comparing places to stay in Offa. Add verified local details before publication.',
   '<h2>Plan your stay in Offa</h2><p>[WRITE ME] Explain the visitor questions this guide will answer, using verified information.</p><h2>Choosing a suitable location</h2><p>[WRITE ME] Add verified neighbourhood, access and location details. Do not estimate distances.</p><h2>Accommodation options to compare</h2><p>[WRITE ME] Describe only accommodation types and facilities confirmed by providers.</p><h2>Rates, facilities and policies</h2><ul><li>[WRITE ME] Verify current room rates with each property.</li><li>[WRITE ME] Verify included facilities and additional charges.</li><li>[WRITE ME] Verify cancellation, check-in and payment policies.</li></ul><h2>Before you confirm a stay</h2><p>[WRITE ME] Add practical questions guests should ask the property.</p><h2>Explore accommodation in Offa</h2><p>[WRITE ME] Add a factual closing note and link to live Hotelnearby listings.</p>',
   'where-to-stay','offa',array['Offa','where to stay','accommodation']),
  ('journal'::public.post_type,'A weekend in Omu-Aran','a-weekend-in-omu-aran',
   'A story-led weekend guide to Omu-Aran, to be completed with verified places, experiences and practical details.',
   '<h2>Arriving in Omu-Aran</h2><p>[WRITE ME] Add verified arrival information and practical context. Do not assume transport routes or journey times.</p><h2>Where to stay</h2><p>[WRITE ME] Add confirmed accommodation options and link to live listings.</p><h2>A day shaped around the town</h2><p>[WRITE ME] Add only experiences, venues and opening details personally verified by the editorial team.</p><h2>Food and local recommendations</h2><p>[WRITE ME] Add verified food options, names and current operating information.</p><h2>Planning the weekend</h2><p>[WRITE ME] Add confirmed costs, useful contacts and practical advice only where verified.</p><h2>One last note before you go</h2><p>[WRITE ME] Finish with a concise, accurate reflection and a link to accommodation listings.</p>',
   'travel-tips','omu-aran',array['Omu-Aran','weekend','journal'])
)
insert into public.posts(type,title,slug,excerpt,body,status,category_id,location_id,tags)
select s.type,s.title,s.slug,s.excerpt,s.body,'draft',c.id,l.id,s.tags
from seeds s
join public.categories c on c.slug=s.category_slug
join public.locations l on l.slug=s.town_slug
on conflict(type,slug) do nothing;
