import { redirect } from 'next/navigation';
import { ListingEditor } from '@/components/provider/listings/listing-editor';
import { createClient } from '@/lib/supabase/server';
import { hasSubscriptionAccess } from '@/lib/billing/access';

export default async function NewListingPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const [{ data: locations }, { data: subscription }] = await Promise.all([
    supabase.from('locations').select('id,name,state').eq('is_active', true).order('sort_order').order('name'),
    supabase.from('subscriptions').select('plan_id,status,trial_ends_at,current_period_end').eq('provider_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  const hasAccess = subscription ? hasSubscriptionAccess(subscription) : false;
  const { data: plan } = hasAccess && subscription?.plan_id ? await supabase.from('plans').select('listing_limit,photo_limit').eq('id', subscription.plan_id).maybeSingle() : { data: null };
  if (!plan) redirect('/provider/billing?reason=plan-required');
  const { count } = await supabase.from('listings').select('id', { count: 'exact', head: true }).eq('provider_id', user.id);
  if (plan?.listing_limit != null && (count ?? 0) >= plan.listing_limit) redirect('/provider/listings?limit=reached');
  return <ListingEditor userId={user.id} locations={locations ?? []} initialListing={null} initialImages={[]} photoLimit={plan?.photo_limit ?? null} />;
}
