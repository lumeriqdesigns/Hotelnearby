import type { MetadataRoute } from 'next';
import { publicEnv } from '@/lib/env';
import { createPublicClient } from '@/lib/supabase/public';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  const now = new Date();
  const staticPaths = ['', '/about', '/accommodations', '/pricing', '/contact', '/blog', '/journal', '/privacy', '/terms'];
  const staticEntries = staticPaths.map((path) => ({ url: `${base}${path}`, lastModified: now, changeFrequency: (path === '' ? 'daily' : 'monthly') as 'daily' | 'monthly', priority: path === '' ? 1 : path === '/accommodations' ? 0.9 : 0.6 }));
  const supabase = createPublicClient();
  const [{ data: towns }, listings, posts] = await Promise.all([
    supabase.from('locations').select('slug,updated_at').eq('is_active', true),
    (async () => {
      const rows: { id: string; slug: string; updated_at: string | null; provider_id: string }[] = [];
      for (let offset = 0; ; offset += 1000) {
        const { data } = await supabase.from('listings').select('id,slug,updated_at,provider_id').eq('status', 'approved').eq('is_paused', false).range(offset, offset + 999);
        const page = data ?? [];
        rows.push(...page);
        if (page.length < 1000) break;
      }
      return rows;
    })(),
    (async () => {
      const rows: { type: 'blog' | 'journal'; slug: string; updated_at: string | null; published_at: string | null }[] = [];
      for (let offset = 0; ; offset += 1000) {
        const { data } = await supabase.from('posts').select('type,slug,updated_at,published_at').eq('status', 'published').in('type', ['blog', 'journal']).lte('published_at', now.toISOString()).range(offset, offset + 999);
        const page = data ?? [];
        rows.push(...page);
        if (page.length < 1000) break;
      }
      return rows;
    })(),
  ]);
  const liveListings: typeof listings = [];
  for (let offset = 0; offset < listings.length; offset += 20) {
    const chunk = listings.slice(offset, offset + 20);
    const checked = await Promise.all(chunk.map(async (listing) => {
      const { data: access } = await supabase.rpc('provider_has_active_access', { p_provider: listing.provider_id });
      return access === true ? listing : null;
    }));
    liveListings.push(...checked.filter((listing): listing is (typeof listings)[number] => listing !== null));
  }
  const listingEntries = liveListings.flatMap((listing) => listing ? [{ url: `${base}/accommodations/${listing.slug}`, lastModified: listing.updated_at ? new Date(listing.updated_at) : now, changeFrequency: 'weekly' as const, priority: 0.8 }] : []);
  const townEntries = (towns ?? []).map((town) => ({ url: `${base}/locations/${town.slug}`, lastModified: town.updated_at ? new Date(town.updated_at) : now, changeFrequency: 'weekly' as const, priority: 0.7 }));
  const postEntries = posts.map((post) => ({ url: `${base}/${post.type}/${post.slug}`, lastModified: post.updated_at ? new Date(post.updated_at) : post.published_at ? new Date(post.published_at) : now, changeFrequency: 'monthly' as const, priority: 0.65 }));
  return [...staticEntries, ...townEntries, ...listingEntries, ...postEntries];
}
