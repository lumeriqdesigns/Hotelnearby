import 'server-only';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/rate-limit';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';

export const runtime = 'nodejs';
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  if (!(await rateLimit('billing-status', `user:${user.id}`, RATE_LIMIT_POLICY.privateApiRead.windowSeconds, RATE_LIMIT_POLICY.privateApiRead.max))) return NextResponse.json({ ok: false }, { status: 429 });
  const { data: subscription, error } = await supabase.from('subscriptions')
    .select('status,current_period_end,is_early_bird,early_bird_ends_at,plan_id')
    .eq('provider_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (error) return NextResponse.json({ ok: false }, { status: 500 });
  let planName: string | null = null;
  let planSlug: string | null = null;
  if (subscription?.plan_id) {
    const { data: plan } = await supabase.from('plans').select('name,slug').eq('id', subscription.plan_id).maybeSingle();
    planName = plan?.name ?? null;
    planSlug = plan?.slug ?? null;
  }
  return NextResponse.json({ ok: true, subscription: subscription ? { ...subscription, plan_name: planName, plan_slug: planSlug } : null });
}
