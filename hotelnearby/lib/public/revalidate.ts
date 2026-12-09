import { revalidatePath, revalidateTag } from 'next/cache';
export function revalidatePublicContent(kind: 'listings' | 'posts' | 'locations' | 'all' = 'all') {
  revalidatePath('/sitemap.xml');
  if (kind === 'listings' || kind === 'all') { revalidateTag('public-listings', 'max'); revalidatePath('/accommodations'); revalidatePath('/'); }
  if (kind === 'posts' || kind === 'all') { revalidateTag('public-posts', 'max'); revalidatePath('/blog'); revalidatePath('/journal'); revalidatePath('/'); }
  if (kind === 'locations' || kind === 'all') { revalidateTag('public-locations', 'max'); revalidatePath('/'); }
}
