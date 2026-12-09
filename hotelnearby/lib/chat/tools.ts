import 'server-only';
import { createPublicClient } from '@/lib/supabase/public';
import { CHAT_KNOWLEDGE, CHAT_LAUNCH_TOWNS, type SiteInfoTopic } from './knowledge';
import { searchListingsSchema, siteInfoSchema, type SearchListingsArgs } from './schemas';

export const CHAT_TOOLS = [
  { type: 'function' as const, name: 'search_listings', description: 'Find currently public, approved accommodation listings in active Hotelnearby towns. Use when the visitor asks for hotels or places to stay.', strict: true, parameters: { type: 'object', properties: { town: { type: ['string', 'null'] }, type: { type: ['string', 'null'], enum: ['hotel', 'guesthouse', 'lodge', 'resort', 'apartment', null] }, max_price_naira: { type: ['number', 'null'] }, amenities: { type: ['array', 'null'], items: { type: 'string' } }, query: { type: ['string', 'null'] } }, required: ['town', 'type', 'max_price_naira', 'amenities', 'query'], additionalProperties: false } },
  { type: 'function' as const, name: 'get_site_info', description: 'Get Hotelnearby information for one of the allowed topics only.', strict: true, parameters: { type: 'object', properties: { topic: { type: 'string', enum: ['pricing', 'how_it_works_for_guests', 'how_to_list_your_hotel', 'contact', 'towns_covered', 'privacy'] } }, required: ['topic'], additionalProperties: false } },
];

async function searchListings(raw: unknown) {
  const args: SearchListingsArgs = searchListingsSchema.parse(raw);
  const supabase = createPublicClient();
  const { data: locations, error: locationError } = await supabase.from('locations').select('id,name').eq('is_active', true).order('sort_order');
  if (locationError) throw new Error('Listings are temporarily unavailable.');
  const activeLocations = (locations ?? []).filter((location) => CHAT_LAUNCH_TOWNS.some((town) => town.toLocaleLowerCase() === location.name.toLocaleLowerCase()));
  if (activeLocations.length === 0) return { found: [], town_not_covered: Boolean(args.town), covered_towns: [] };
  const matchedTown = args.town ? activeLocations.find((location) => location.name.toLocaleLowerCase() === args.town!.toLocaleLowerCase()) : undefined;
  if (args.town && !matchedTown) return { found: [], town_not_covered: true, covered_towns: activeLocations.map((location) => location.name) };
  let query = supabase.from('listings').select('id,provider_id,title,slug,location_id,type,price_from_kobo,price_to_kobo,amenities,cover_image_url').eq('status', 'approved').eq('is_paused', false).in('location_id', matchedTown ? [matchedTown.id] : activeLocations.map((location) => location.id));
  if (args.type) query = query.eq('type', args.type);
  if (args.max_price_naira) query = query.lte('price_from_kobo', args.max_price_naira * 100);
  if (args.amenities?.length) query = query.contains('amenities', args.amenities);
  if (args.query) query = query.ilike('title', `%${args.query}%`);
  query = query.order('rank', { ascending: false }).order('created_at', { ascending: false }).limit(30);
  const { data: rows, error } = await query;
  if (error) throw new Error('Listings are temporarily unavailable.');
  const candidates = rows ?? [];
  const providers = [...new Set(candidates.map((row) => row.provider_id))];
  const access = await Promise.all(providers.map(async (providerId) => {
    const { data } = await supabase.rpc('provider_has_active_access', { p_provider: providerId });
    return [providerId, data === true] as const;
  }));
  const activeProviderIds = new Set(access.filter(([, active]) => active).map(([providerId]) => providerId));
  const townById = new Map(activeLocations.map((location) => [location.id, location.name]));
  const found = candidates.filter((row) => activeProviderIds.has(row.provider_id)).slice(0, 5).map((row) => ({
    id: row.id, title: row.title, slug: row.slug, town: townById.get(row.location_id) ?? 'Kwara', type: row.type,
    price_from_naira: row.price_from_kobo == null ? null : row.price_from_kobo / 100,
    price_to_naira: row.price_to_kobo == null ? null : row.price_to_kobo / 100,
    amenities: row.amenities, cover_image_url: row.cover_image_url,
  }));
  return { found, town_not_covered: false, covered_towns: activeLocations.map((location) => location.name) };
}

async function getSiteInfo(raw: unknown) {
  const { topic } = siteInfoSchema.parse(raw);
  const supabase = createPublicClient();
  const base = CHAT_KNOWLEDGE[topic as SiteInfoTopic];
  if (topic === 'pricing') {
    const { data: plans } = await supabase.from('plans').select('name,tagline,regular_price_kobo,listing_limit,photo_limit,features').eq('is_active', true).order('sort_order');
    return { topic, guidance: base, plans: (plans ?? []).map((plan) => ({ name: plan.name, tagline: plan.tagline, regular_price_naira: plan.regular_price_kobo / 100, listing_limit: plan.listing_limit, photo_limit: plan.photo_limit, features: plan.features })) };
  }
  if (topic === 'contact') {
    const { data } = await supabase.rpc('public_site_settings');
    const settings = data && typeof data === 'object' && !Array.isArray(data) ? data as Record<string, unknown> : {};
    const contact = settings.site_contact && typeof settings.site_contact === 'object' && !Array.isArray(settings.site_contact) ? settings.site_contact as Record<string, unknown> : {};
    return { topic, guidance: base, contact: { phone: typeof contact.phone === 'string' ? contact.phone : null, whatsapp: typeof contact.whatsapp === 'string' ? contact.whatsapp : null, email: typeof contact.email === 'string' ? contact.email : null, address: typeof contact.address === 'string' ? contact.address : null }, url: '/contact' };
  }
  if (topic === 'towns_covered') return { topic, guidance: base, towns: CHAT_LAUNCH_TOWNS };
  return { topic, guidance: base, url: topic === 'privacy' ? '/privacy' : topic === 'how_to_list_your_hotel' ? '/register' : undefined };
}

export async function executeChatTool(name: string, rawArguments: string) {
  const parsed = JSON.parse(rawArguments) as unknown;
  if (name === 'search_listings') return searchListings(parsed);
  if (name === 'get_site_info') return getSiteInfo(parsed);
  throw new Error('Unsupported chat tool.');
}
