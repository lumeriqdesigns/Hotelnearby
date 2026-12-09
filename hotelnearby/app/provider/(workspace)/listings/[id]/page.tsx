import { notFound, redirect } from 'next/navigation';
import { ListingEditor } from '@/components/provider/listings/listing-editor';
import { createClient } from '@/lib/supabase/server';
import { hasSubscriptionAccess } from '@/lib/billing/access';

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const [{ data: listing }, { data: locations }, { data: images }, { data: subscription }] = await Promise.all([
    supabase.from('listings').select('id,title,slug,type,location_id,address,latitude,longitude,description,house_rules,room_types,amenities,price_from_kobo,price_to_kobo,status,rejection_reason,is_paused,cover_image_url').eq('id', id).eq('provider_id', user.id).maybeSingle(),
    supabase.from('locations').select('id,name,state').eq('is_active', true).order('sort_order').order('name'),
    supabase.from('listing_images').select('id,url,storage_path,alt,position').eq('listing_id', id).order('position'),
    supabase.from('subscriptions').select('plan_id,status,trial_ends_at,current_period_end').eq('provider_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!listing) notFound();
  const hasAccess = subscription ? hasSubscriptionAccess(subscription) : false;
  const { data: plan } = hasAccess && subscription?.plan_id ? await supabase.from('plans').select('listing_limit,photo_limit').eq('id', subscription.plan_id).maybeSingle() : { data: null };
  return <ListingEditor userId={user.id} locations={locations ?? []} initialListing={listing} initialImages={images ?? []} photoLimit={plan?.photo_limit ?? null} />;
}
