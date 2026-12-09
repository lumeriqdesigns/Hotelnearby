import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, BedDouble, ClipboardCheck, ImagePlus, MessageSquareText, Plus, Sparkles } from 'lucide-react';
import { PlanBanner } from '@/components/billing/plan-banner';
import { Badge } from '@/components/ui/badge';
import { GlassCard } from '@/components/ui/glass-card';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/server';

const since = () => new Date(Date.now() - 7 * 86400000).toISOString();

export default async function ProviderOverviewPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const [{ data: provider }, { data: listings }, { count: enquiriesThisWeek }, { count: photoCount }, { data: subscription }, { data: plans }, { data: earlyBird }, { data: hasAccess }] = await Promise.all([
    supabase.from('providers').select('business_name,description,contact_phone,whatsapp_number,address,location_id,is_verified').eq('id', user.id).maybeSingle(),
    supabase.from('listings').select('id,status,is_paused').eq('provider_id', user.id),
    supabase.from('enquiries').select('id', { count: 'exact', head: true }).eq('provider_id', user.id).eq('status', 'new').gte('created_at', since()),
    supabase.from('listing_images').select('id', { count: 'exact', head: true }),
    supabase.from('subscriptions').select('*').eq('provider_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('plans').select('id,slug,name,tagline,regular_price_kobo,early_bird_price_kobo,listing_limit,photo_limit,ai_monthly_quota,features,has_analytics').eq('is_active', true).order('sort_order'),
    supabase.rpc('early_bird_available'),
    supabase.rpc('provider_has_active_access', { p_provider: user.id }),
  ]);
  if (!provider) redirect('/provider/onboarding');
  const { data: currentPlan } = subscription ? await supabase.from('plans').select('id,slug,name,tagline,regular_price_kobo,early_bird_price_kobo,listing_limit,photo_limit,ai_monthly_quota,features,has_analytics').eq('id', subscription.plan_id).maybeSingle() : { data: null };
  const plan = currentPlan;
  const allListings = listings ?? [];
  const live = hasAccess ? allListings.filter((item) => item.status === 'approved' && !item.is_paused).length : 0;
  const pending = allListings.filter((item) => item.status === 'pending').length;
  const completeProfile = Boolean(provider.business_name && provider.contact_phone && provider.address && provider.location_id);
  const hasListing = allListings.length > 0;
  const hasPhotos = (photoCount ?? 0) > 0;
  const submitted = allListings.some((item) => item.status === 'pending' || item.status === 'approved');
  const checklist = [
    { label: 'Complete your business profile', done: completeProfile, href: '/provider/profile', action: 'Complete profile', icon: ClipboardCheck },
    { label: 'Add your first listing', done: hasListing, href: '/provider/listings', action: 'Add a listing', icon: BedDouble },
    { label: 'Add photos to a listing', done: hasPhotos, href: '/provider/listings', action: 'Add photos', icon: ImagePlus },
    { label: 'Submit a listing for review', done: submitted, href: '/provider/listings', action: 'Review listings', icon: Sparkles },
  ];
  const finished = checklist.every((item) => item.done);
  return <div className="space-y-7">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-medium text-lagoon">Your workspace</p><h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">Overview</h1><p className="mt-2 text-sm text-ink/65">A clear view of your hotel presence on Hotelnearby.</p></div><Button asChild><Link href="/provider/listings"><Plus className="h-4 w-4" /> Add a listing</Link></Button></div>

    <PlanBanner subscription={subscription ? { status: subscription.status, trial_ends_at: subscription.trial_ends_at, current_period_end: subscription.current_period_end, is_early_bird: subscription.is_early_bird, early_bird_ends_at: subscription.early_bird_ends_at } : null} plan={plan} plans={plans ?? []} earlyBirdAvailable={Boolean(earlyBird)} />

    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Business overview">
      <Metric title="Live listings" value={live} detail={live ? 'Visible to guests' : 'No live listings yet'} icon={BedDouble} href="/provider/listings" />
      <Metric title="Awaiting review" value={pending} detail={pending ? 'Submitted for approval' : 'Nothing waiting for review'} icon={ClipboardCheck} href="/provider/listings" />
      <Metric title="New enquiries" value={enquiriesThisWeek ?? 0} detail="Received in the last 7 days" icon={MessageSquareText} href="/provider/enquiries" />
      <div className="flex min-h-[142px] flex-col justify-between rounded-2xl border border-pine/10 bg-white p-5"><div className="flex items-center justify-between"><p className="text-sm font-medium text-ink/65">Plan status</p><Badge variant={subscription?.status === 'active' ? 'success' : subscription?.status === 'trialing' ? 'info' : 'neutral'}>{subscription?.status ?? 'No plan'}</Badge></div><div><p className="font-display text-xl font-semibold capitalize text-ink">{plan?.name ?? 'Choose a plan'}</p><Link href="/provider/billing" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-lagoon">View plan details <ArrowRight className="h-3 w-3" /></Link></div></div>
    </section>

    {!finished && <section className="rounded-3xl border border-pine/10 bg-white p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-xl font-semibold text-ink">Getting started</h2><p className="mt-1 text-sm text-ink/65">Complete these steps to get your business ready for guests.</p></div><Badge variant="info">{checklist.filter((item) => item.done).length} of 4 complete</Badge></div><div className="mt-5 grid gap-3 sm:grid-cols-2">{checklist.map((item) => <div key={item.label} className={`flex items-center gap-3 rounded-2xl border p-4 ${item.done ? 'border-lagoon/15 bg-mist/55' : 'border-pine/10 bg-white'}`}><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${item.done ? 'bg-lagoon/10 text-lagoon' : 'bg-mist text-pine'}`}>{item.done ? <ClipboardCheck className="h-4 w-4" /> : <item.icon className="h-4 w-4" />}</span><div className="min-w-0 flex-1"><p className={`text-sm font-semibold ${item.done ? 'text-ink/65 line-through' : 'text-ink'}`}>{item.label}</p>{!item.done && <Link href={item.href} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-lagoon">{item.action} <ArrowRight className="h-3 w-3" /></Link>}</div>{item.done && <Badge variant="success">Done</Badge>}</div>)}</div></section>}

    {allListings.length === 0 && <GlassCard className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-display text-lg font-semibold text-ink">Your first listing starts here</h2><p className="mt-1 max-w-xl text-sm text-ink/65">Add a hotel, lodge or guesthouse so guests can discover your business.</p></div><Button asChild><Link href="/provider/listings">Create listing <ArrowRight className="h-4 w-4" /></Link></Button></GlassCard>}
  </div>;
}

function Metric({ title, value, detail, icon: Icon, href }: { title: string; value: number; detail: string; icon: LucideIcon; href: string }) {
  return <Link href={href} className="group"><div className="flex min-h-[142px] flex-col justify-between rounded-2xl border border-pine/10 bg-white p-5 transition-colors group-hover:border-lagoon/30"><div className="flex items-center justify-between"><p className="text-sm font-medium text-ink/65">{title}</p><span className="rounded-xl bg-mist p-2 text-pine"><Icon className="h-4 w-4" /></span></div><div className="flex items-end justify-between"><div><p className="font-display text-3xl font-semibold tabular-nums text-ink">{value}</p><p className="mt-1 text-xs text-ink/65">{detail}</p></div><ArrowRight className="mb-1 h-4 w-4 text-lagoon opacity-0 transition-opacity group-hover:opacity-100" /></div></div></Link>;
}
