-- Hotelnearby / 007 / Starter data
-- Safe to re-run: every insert uses ON CONFLICT.

-- Launch towns (centre points are approximate). Add other towns later by inserting more rows.
insert into public.locations (name, slug, state, description, latitude, longitude, sort_order) values
  ('Ilorin',    'ilorin',    'Kwara', 'Hotels, lodges and guesthouses in Ilorin, the Kwara State capital.', 8.4966, 4.5421, 1),
  ('Offa',      'offa',      'Kwara', 'Places to stay in Offa, Kwara State.',                                8.1496, 4.7194, 2),
  ('Omu-Aran',  'omu-aran',  'Kwara', 'Places to stay in Omu-Aran, Kwara State.',                            8.1384, 5.0954, 3)
on conflict (slug) do nothing;

-- Plans. Prices are in kobo. Fill in the Paystack plan codes after creating the plans on your Paystack dashboard.
--   Listed:   5,000 regular / 4,000 early bird      Featured: 12,500 regular / 10,000 early bird
insert into public.plans
  (slug, name, tagline, regular_price_kobo, early_bird_price_kobo,
   listing_limit, photo_limit, ai_monthly_quota, priority_rank, featured_slots, has_analytics, features, sort_order)
values
  ('listed', 'Listed', 'Get found by guests nearby',
   500000, 400000, 2, 8, 20, 0, false, false,
   array[
     'Up to 2 listings',
     'Up to 8 photos per listing',
     'Enquiries sent to your dashboard',
     'AI help with descriptions (20 uses a month)',
     'Standard placement in search'
   ], 1),
  ('featured', 'Featured', 'Be seen first',
   1250000, 1000000, 10, 25, 200, 1, true, true,
   array[
     'Up to 10 listings',
     'Up to 25 photos per listing',
     'Priority placement and a Featured badge',
     'Spots on the home page and town pages',
     'Enquiry and view analytics',
     'AI help (200 uses a month)',
     'Priority WhatsApp support'
   ], 2)
on conflict (slug) do nothing;

-- Early-bird offer: 20 percent off for one year. Admins can change these values in the dashboard.
insert into public.app_settings (key, value) values
  ('early_bird', '{"open": true, "max_providers": 50}'::jsonb)
on conflict (key) do nothing;

insert into public.categories (name, slug) values
  ('Where to stay',   'where-to-stay'),
  ('Things to do',    'things-to-do'),
  ('Food and drink',  'food-and-drink'),
  ('Travel tips',     'travel-tips')
on conflict (slug) do nothing;

-- Placeholder legal text. Replace with lawyer-reviewed Terms and Privacy Policy before launch.
insert into public.legal_documents (doc_type, version, title, content, is_current) values
  ('terms',   '0.1', 'Terms and Conditions', 'DRAFT. Replace this text with lawyer-reviewed terms before launch.', true),
  ('privacy', '0.1', 'Privacy Policy',       'DRAFT. Replace this text with a lawyer-reviewed privacy policy before launch.', true)
on conflict (doc_type, version) do nothing;
