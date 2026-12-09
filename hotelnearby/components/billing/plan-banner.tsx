'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { ArrowRight, CheckCircle2, CreditCard, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PriceTag } from '@/components/ui/price-tag';
import { startProviderTrial } from '@/app/provider/actions';
import { formatNaira } from '@/lib/money';

type Plan = { id: string; slug: string; name: string; tagline: string | null; regular_price_kobo: number; early_bird_price_kobo: number; listing_limit: number; photo_limit: number; ai_monthly_quota: number; features: string[]; has_analytics: boolean };
type Subscription = { status: 'trialing'|'active'|'past_due'|'cancelled'|'expired'; trial_ends_at: string | null; current_period_end: string | null; is_early_bird: boolean; early_bird_ends_at: string | null };
const date = (value: string) => new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
const daysUntil = (value: string) => Math.max(0, Math.ceil((new Date(value).getTime() - Date.now()) / 86400000));

export function PlanBanner({ subscription, plan, plans, earlyBirdAvailable }: { subscription: Subscription | null; plan: Plan | null; plans: Plan[]; earlyBirdAvailable: boolean }) {
  const [message, setMessage] = useState('');
  const [trialUsed, setTrialUsed] = useState(false);
  const [busySlug, setBusySlug] = useState('');
  const [pending, startTransition] = useTransition();
  const chooseTrial = (slug: string) => startTransition(async () => {
    setBusySlug(slug); setMessage('');
    const result = await startProviderTrial(slug);
    if (!result.ok) { setMessage(result.error); if (result.error.toLowerCase().includes('trial has already been used')) setTrialUsed(true); }
    else window.location.reload();
    setBusySlug('');
  });

  if (!subscription) return <section className="rounded-3xl border border-pine/15 bg-white p-5 shadow-sm sm:p-7">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><Badge variant="info">Your next step</Badge><h2 className="mt-3 font-display text-2xl font-semibold text-ink">Start your 14-day free trial</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-ink/65">Choose the plan that fits your business. Your first 14 days are free; choose a paid plan after your trial to keep your listings visible.</p></div><span className="rounded-2xl bg-mist p-3 text-pine"><Sparkles className="h-6 w-6" /></span></div>
    <div className="mt-6 grid gap-4 md:grid-cols-2">{plans.map((item) => <article key={item.id} className={`rounded-2xl border p-5 ${item.slug === 'featured' ? 'border-saffron/70 bg-[#FFFBF0]' : 'border-pine/10 bg-[#FAFCFB]'}`}>
      <div className="flex items-center justify-between gap-2"><h3 className="font-display text-xl font-semibold text-ink">{item.name}</h3>{item.slug === 'featured' && <Badge variant="featured">Featured</Badge>}</div>
      <p className="mt-1 text-sm text-ink/65">{item.tagline}</p>
      <div className="mt-4 flex items-baseline gap-2"><PriceTag amountKobo={earlyBirdAvailable ? item.early_bird_price_kobo : item.regular_price_kobo} /> <span className="text-xs text-ink/65">per month</span><span className="text-xs text-ink/65">after trial</span></div>
      {earlyBirdAvailable && <p className="mt-1 text-xs text-ink/65">Early-bird rate · regular {formatNaira(item.regular_price_kobo)}/month</p>}
      <ul className="mt-4 space-y-2">{item.features.slice(0, 5).map((feature) => <li key={feature} className="flex gap-2 text-sm text-ink/70"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-lagoon" />{feature}</li>)}</ul>
      {trialUsed ? <Button className="mt-5 w-full" asChild variant={item.slug === 'featured' ? 'primary' : 'secondary'}><Link href="/provider/billing">Choose {item.name} <ArrowRight className="h-4 w-4" /></Link></Button> : <Button className="mt-5 w-full" variant={item.slug === 'featured' ? 'primary' : 'secondary'} loading={pending && busySlug === item.slug} onClick={() => chooseTrial(item.slug)}>Start {item.name} trial <ArrowRight className="h-4 w-4" /></Button>}
    </article>)}</div>
    {message && <p role="alert" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{message} <Link href="/provider/billing" className="font-semibold underline">View paid plans</Link></p>}
  </section>;

  if (subscription.status === 'trialing') {
    const remaining = subscription.trial_ends_at ? daysUntil(subscription.trial_ends_at) : 0;
    return <section className="flex flex-col gap-4 rounded-3xl border border-lagoon/20 bg-[#F0F8F5] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"><div><Badge variant="info">Free trial</Badge><h2 className="mt-2 font-display text-xl font-semibold text-ink">{remaining} {remaining === 1 ? 'day' : 'days'} left in your {plan?.name ?? ''} trial</h2><p className="mt-1 text-sm leading-6 text-ink/65">Your trial ends {subscription.trial_ends_at ? date(subscription.trial_ends_at) : 'soon'}. Choose a paid plan before it ends to keep your listings visible.</p></div><Button asChild><Link href="/provider/billing">Choose a plan <ArrowRight className="h-4 w-4" /></Link></Button></section>;
  }
  if (subscription.status === 'active') return <section className="flex flex-col gap-4 rounded-3xl border border-pine/10 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"><div><div className="flex flex-wrap items-center gap-2"><Badge variant="success">Active</Badge>{subscription.is_early_bird && <Badge variant="featured">Early bird</Badge>}</div><h2 className="mt-2 font-display text-xl font-semibold text-ink">{plan?.name ?? 'Your plan'} plan is active</h2><p className="mt-1 text-sm text-ink/65">{subscription.current_period_end ? `Next renewal: ${date(subscription.current_period_end)}.` : 'Your subscription is active.'}{subscription.is_early_bird && subscription.early_bird_ends_at ? ` Early-bird pricing ends ${date(subscription.early_bird_ends_at)}.` : ''}</p></div><Button variant="secondary" asChild><Link href="/provider/billing">Manage billing <CreditCard className="h-4 w-4" /></Link></Button></section>;
  if (subscription.status === 'past_due') {
    const graceEnd = subscription.current_period_end ? new Date(new Date(subscription.current_period_end).getTime() + 5 * 86400000).toISOString() : new Date().toISOString();
    return <section className="flex flex-col gap-4 rounded-3xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"><div><Badge variant="warning">Payment due</Badge><h2 className="mt-2 font-display text-xl font-semibold text-ink">Update your payment</h2><p className="mt-1 text-sm text-ink/65">You have {daysUntil(graceEnd)} grace days left. Update your payment before {date(graceEnd)} to avoid your listings being hidden.</p></div><Button asChild><Link href="/provider/billing">Update payment <ArrowRight className="h-4 w-4" /></Link></Button></section>;
  }
  if (subscription.status === 'cancelled' && subscription.current_period_end && new Date(subscription.current_period_end).getTime() > Date.now()) return <section className="flex flex-col gap-4 rounded-3xl border border-pine/10 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"><div><Badge variant="warning">Cancelled</Badge><h2 className="mt-2 font-display text-xl font-semibold text-ink">Access until {date(subscription.current_period_end)}</h2><p className="mt-1 text-sm text-ink/65">Your listings remain available until the end of the paid period.</p></div><Button asChild><Link href="/provider/billing">Renew plan <ArrowRight className="h-4 w-4" /></Link></Button></section>;
  return <section className="flex flex-col gap-4 rounded-3xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"><div><Badge variant="danger">Expired</Badge><h2 className="mt-2 font-display text-xl font-semibold text-ink">Your listings are hidden</h2><p className="mt-1 text-sm text-ink/65">Subscribe to bring them back and let guests find your business again.</p></div><Button asChild><Link href="/provider/billing">Subscribe to a plan <ArrowRight className="h-4 w-4" /></Link></Button></section>;
}
