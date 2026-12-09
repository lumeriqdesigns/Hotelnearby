import type { Metadata } from 'next';
import { BreadcrumbJsonLd } from '@/components/public/breadcrumb-jsonld';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { PageContainer } from '@/components/layout/page-container';
import { createPublicClient } from '@/lib/supabase/public';
import { AccommodationResults } from '@/components/public/accommodation-results';

export const revalidate = 300;

export const metadata: Metadata = { title: 'Hotels and places to stay in Kwara State', description: 'Find hotels, guesthouses, lodges and apartments in Ilorin, Offa and Omu-Aran. Compare details and contact properties directly.', alternates: { canonical: '/accommodations' }, openGraph: { title: 'Hotels and places to stay in Kwara State | Hotelnearby', description: 'Browse accommodation in Ilorin, Offa and Omu-Aran.', images: ['/og?title=Find%20accommodation%20in%20Kwara%20State'] }, twitter: { card: 'summary_large_image', images: ['/og?title=Find%20accommodation%20in%20Kwara%20State'] } };
const PAGE_SIZE = 12;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;
export default async function AccommodationsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 120) : '';
  const town = typeof params.town === 'string' ? params.town : '';
  const type = typeof params.type === 'string' ? params.type : '';
  const min = Number(params.min ?? 0); const max = Number(params.max ?? 0);
  const amenity = typeof params.amenity === 'string' ? params.amenity : '';
  const sort = typeof params.sort === 'string' ? params.sort : 'recommended';
  const checkIn = typeof params.check_in === 'string' ? params.check_in : '';
  const checkOut = typeof params.check_out === 'string' ? params.check_out : '';
  const page = 1; // The first page is always server-rendered; subsequent pages append through the API.
  const supabase = createPublicClient();
  const [{ data: locations }, { data: rows, error }] = await Promise.all([
    supabase.from('locations').select('id,name,slug').eq('is_active', true).order('sort_order'),
    (async () => {
      let query = supabase.from('listings').select('id,title,slug,type,description,cover_image_url,price_from_kobo,price_to_kobo,amenities,is_featured,rank,created_at,location_id,latitude,longitude').eq('status','approved').eq('is_paused',false);
      if (q) query = query.ilike('title', `%${q}%`);
      if (town) query = query.eq('location_id', town);
      if (type) query = query.eq('type', type as 'hotel' | 'guesthouse' | 'lodge' | 'resort' | 'apartment');
      if (amenity) query = query.contains('amenities', [amenity]);
      if (Number.isFinite(min) && min > 0) { const floor = Math.round(min * 100); query = query.or(`price_to_kobo.gte.${floor},and(price_to_kobo.is.null,price_from_kobo.gte.${floor})`); }
      if (Number.isFinite(max) && max > 0) query = query.lte('price_from_kobo', Math.round(max * 100));
      if (sort === 'low') query = query.order('price_from_kobo', { ascending: true, nullsFirst: false });
      else if (sort === 'high') query = query.order('price_from_kobo', { ascending: false, nullsFirst: false });
      else if (sort === 'newest') query = query.order('created_at', { ascending: false });
      else query = query.order('rank', { ascending: false }).order('created_at', { ascending: false });
      return query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    })(),
  ]);
  const townMap = new Map((locations ?? []).map((l) => [l.id, l]));
  const hasFilters = Boolean(q || town || type || min || max || amenity || checkIn || checkOut);
  const paramsForNext = new URLSearchParams();
  for (const [key, value] of Object.entries({ q, town, type, min: min || '', max: max || '', amenity, sort, check_in: checkIn, check_out: checkOut })) if (value) paramsForNext.set(key, String(value));
  paramsForNext.set('page', String(page + 1));
  const shown = rows ?? [];
  return <> <BreadcrumbJsonLd items={[{ name: 'Home', path: '/' }, { name: 'Accommodations', path: '/accommodations' }]} /> <PageContainer className="py-10 sm:py-14">
    <div className="max-w-3xl"><p className="text-sm font-semibold text-lagoon">Find your stay</p><h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">Accommodations</h1><p className="mt-4 text-ink/65">Explore places to stay across Ilorin, Offa, Omu-Aran and more of Kwara.</p></div>
    <form action="/accommodations" className="mt-8 grid gap-3 rounded-3xl border border-pine/10 bg-white p-4 shadow-sm md:grid-cols-6 md:p-5">
      <label className="relative md:col-span-2"><span className="sr-only">Search by property title</span><Search className="absolute left-3 top-3.5 h-4 w-4 text-ink/65"/><input name="q" defaultValue={q} placeholder="Search accommodation" className="w-full rounded-xl border border-pine/15 bg-mist/50 py-3 pl-10 pr-3 text-sm outline-none focus:border-lagoon"/></label>
      <select name="town" defaultValue={town} className="rounded-xl border border-pine/15 bg-white px-3 py-3 text-sm"><option value="">All towns</option>{(locations ?? []).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
      <select name="type" defaultValue={type} className="rounded-xl border border-pine/15 bg-white px-3 py-3 text-sm"><option value="">All types</option>{['hotel','guesthouse','lodge','resort','apartment'].map(v => <option key={v} value={v}>{v[0].toUpperCase()+v.slice(1)}</option>)}</select>
      <select name="amenity" defaultValue={amenity} className="rounded-xl border border-pine/15 bg-white px-3 py-3 text-sm"><option value="">Any amenity</option>{['Generator or power backup','Water supply','24-hour security','Parking','Wi-Fi','Air conditioning','Breakfast','Restaurant','Laundry','Swimming pool','Conference hall','Airport pickup','Wheelchair access','TV'].map(v=><option key={v} value={v}>{v}</option>)}</select>
      <select name="sort" defaultValue={sort} className="rounded-xl border border-pine/15 bg-white px-3 py-3 text-sm"><option value="recommended">Recommended</option><option value="low">Price low to high</option><option value="high">Price high to low</option><option value="newest">Newest</option></select>
      <input name="check_in" type="date" defaultValue={checkIn} aria-label="Check-in date" className="rounded-xl border border-pine/15 bg-white px-3 py-3 text-sm"/><input name="check_out" type="date" defaultValue={checkOut} aria-label="Check-out date" className="rounded-xl border border-pine/15 bg-white px-3 py-3 text-sm"/>
      <div className="flex gap-2 md:col-span-6"><input name="min" type="number" min="0" defaultValue={min || ''} placeholder="Min ₦ / night" className="min-w-0 flex-1 rounded-xl border border-pine/15 px-3 py-3 text-sm"/><input name="max" type="number" min="0" defaultValue={max || ''} placeholder="Max ₦ / night" className="min-w-0 flex-1 rounded-xl border border-pine/15 px-3 py-3 text-sm"/><button className="rounded-xl bg-pine px-6 py-3 text-sm font-semibold text-white">Search</button></div>
    </form>
    <div className="mt-9 flex items-end justify-between gap-4"><div><h2 className="font-display text-2xl font-semibold text-ink">Places to stay</h2><p className="mt-1 text-sm text-ink/65">{shown.length} results on this page{hasFilters ? ' · filters applied' : ''}{checkIn || checkOut ? ' · dates are a reminder to confirm availability with the property' : ''}</p></div>{hasFilters && <Link href="/accommodations" className="text-sm font-semibold text-lagoon">Clear filters</Link>}</div>
    {error ? <p className="mt-8 rounded-2xl bg-amber-50 p-6 text-sm text-amber-900">We could not load accommodations just now. Please try again.</p> : <AccommodationResults loadMoreUrl={`/api/accommodations?${paramsForNext.toString()}`} items={shown.map(item=>({id:item.id,title:item.title,slug:item.slug,type:item.type,cover_image_url:item.cover_image_url,price_from_kobo:item.price_from_kobo,amenities:item.amenities,is_featured:item.is_featured,latitude:item.latitude,longitude:item.longitude,town:townMap.get(item.location_id)?.name??'Kwara'}))}/>}
  </PageContainer> </>;
}
