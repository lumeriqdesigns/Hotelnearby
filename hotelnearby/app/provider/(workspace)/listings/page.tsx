import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ListingList } from '@/components/provider/listings/listing-list';
import { createClient } from '@/lib/supabase/server';
import { hasSubscriptionAccess } from '@/lib/billing/access';

export default async function ProviderListingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const [{ data: listings }, { data: locations }, { data: enquiries }, { data: subscription }] = await Promise.all([
    supabase.from('listings').select('id,title,slug,status,is_paused,rejection_reason,cover_image_url,price_from_kobo,price_to_kobo,location_id,created_at').eq('provider_id', user.id).order('created_at', { ascending: false }),
    supabase.from('locations').select('id,name,state'),
    supabase.from('enquiries').select('listing_id').eq('provider_id', user.id),
    supabase.from('subscriptions').select('plan_id,status,trial_ends_at,current_period_end').eq('provider_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  const hasAccess = subscription ? hasSubscriptionAccess(subscription) : false;
  const { data: plan } = hasAccess && subscription?.plan_id ? await supabase.from('plans').select('listing_limit,photo_limit').eq('id', subscription.plan_id).maybeSingle() : { data: null };
  const townById = new Map((locations ?? []).map((location) => [location.id, location]));
  const counts = new Map<string, number>();
  for (const enquiry of enquiries ?? []) counts.set(enquiry.listing_id, (counts.get(enquiry.listing_id) ?? 0) + 1);
  const rows = (listings ?? []).map((listing) => {
    const town = townById.get(listing.location_id);
    return { ...listing, town: town?.name ?? 'Town unavailable', state: town?.state ?? '', enquiryCount: counts.get(listing.id) ?? 0 };
  });
  const limit = plan?.listing_limit ?? null;
  const photoLimit = plan?.photo_limit ?? null;
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-medium text-lagoon">Your properties</p><h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">Listings</h1><p className="mt-2 text-sm text-ink/65">Manage your property details, photos and guest visibility.</p></div><Button asChild disabled={limit != null && rows.length >= limit}><Link href="/provider/listings/new"><Plus className="h-4 w-4" /> Add a listing</Link></Button></div>
    <ListingList listings={rows} used={rows.length} limit={limit} photoLimit={photoLimit} />
  </div>;
}
