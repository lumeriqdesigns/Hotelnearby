import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { ProviderShell } from '@/components/provider/provider-shell';
import { createClient } from '@/lib/supabase/server';
import { hasSubscriptionAccess } from '@/lib/billing/access';

export default async function ProviderWorkspaceLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: provider } = await supabase.from('providers').select('id,business_name,is_verified').eq('id', user.id).maybeSingle();
  if (!provider) redirect('/provider/onboarding');
  const [{ data: profile }, { count: unread }, { data: quota }, { data: subscription }] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    supabase.from('enquiries').select('id', { count: 'exact', head: true }).eq('provider_id', user.id).is('read_at', null),
    supabase.rpc('ai_quota_remaining', { p_user: user.id }),
    supabase.from('subscriptions').select('plan_id,status,trial_ends_at,current_period_end').eq('provider_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  let hasAnalytics = false;
  if (subscription?.plan_id && hasSubscriptionAccess(subscription)) {
    const { data: plan } = await supabase.from('plans').select('has_analytics').eq('id', subscription.plan_id).maybeSingle();
    hasAnalytics = Boolean(plan?.has_analytics);
  }
  return <ProviderShell
    name={profile?.full_name || user.email || 'Provider'}
    businessName={provider.business_name}
    unreadCount={unread ?? 0}
    aiUsesLeft={quota ?? 0}
    hasAnalytics={hasAnalytics}
  >{children}</ProviderShell>;
}
