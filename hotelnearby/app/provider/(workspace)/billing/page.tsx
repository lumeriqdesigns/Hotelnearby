import 'server-only';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertCircle, ArrowRight, Check, CreditCard, ReceiptText } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatNaira } from '@/lib/money';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasSubscriptionAccess } from '@/lib/billing/access';
import { paystackRequest } from '@/lib/paystack/client';
import { initialisePayment, initialiseRegularPayment, cancelSubscription, reactivateSubscription, changePlan } from './actions';

type Search = Promise<{ error?: string; notice?: string; confirm_regular?: string }>;
const dateLabel = (value: string | null) => value ? new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(new Date(value)) : 'Not available';

export default async function ProviderBillingPage({ searchParams }: { searchParams: Search }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const admin = createAdminClient();
  const [{ data: profile }, { data: provider }, { data: plans }, { data: subscription }, { data: offerOpen }, { data: payments }, { data: transitions }] = await Promise.all([
    supabase.from('profiles').select('role,status,terms_accepted_at').eq('id', user.id).maybeSingle(),
    supabase.from('providers').select('business_name').eq('id', user.id).maybeSingle(),
    supabase.from('plans').select('*').eq('is_active', true).order('sort_order'),
    supabase.from('subscriptions').select('*').eq('provider_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.rpc('early_bird_available'),
    supabase.from('payments').select('*').eq('provider_id', user.id).order('created_at', { ascending: false }).limit(30),
    admin.from('subscription_transitions').select('id,new_plan_id,effective_at,transition_type,status').eq('provider_id', user.id).eq('status', 'scheduled').order('created_at', { ascending: false }).limit(1),
  ]);
  if (!profile || profile.role !== 'provider' || profile.status !== 'active') redirect('/login');
  if (!provider) redirect('/provider/onboarding');
  const currentPlan = subscription ? (plans ?? []).find((plan) => plan.id === subscription.plan_id) ?? null : null;
  let updatePaymentUrl: string | null = null;
  if (subscription?.status === 'past_due' && subscription.paystack_subscription_code) {
    try {
      const manage = await paystackRequest<{ link?: string }>(`/subscription/${encodeURIComponent(subscription.paystack_subscription_code)}/manage/link`);
      const candidate = typeof manage.link === 'string' ? new URL(manage.link) : null;
      if (candidate?.protocol === 'https:' && candidate.hostname === 'paystack.com') updatePaymentUrl = candidate.toString();
    } catch { /* Keep the local billing checkout available if Paystack's management link is unavailable. */ }
  }
  const currentAccess = hasSubscriptionAccess(subscription);
  const earlyBirdPrice = Boolean(offerOpen) || Boolean(subscription?.is_early_bird && (!subscription.early_bird_ends_at || Date.parse(subscription.early_bird_ends_at) > Date.now()));
  const canCheckout = !subscription || ['trialing', 'past_due', 'expired'].includes(subscription.status) || (subscription.status === 'cancelled' && !currentAccess);
  const confirmingRegular = params.confirm_regular === '1' && Boolean(subscription?.is_early_bird && subscription.early_bird_ends_at && Date.parse(subscription.early_bird_ends_at) <= Date.now());
  const noticeText: Record<string, string> = {
    'cancel-scheduled': 'Your subscription is set not to renew. Your paid access remains available until the current period ends.',
    reactivated: 'Your subscription is set to renew again.',
    'plan-change-scheduled': 'Your new plan is scheduled for the next renewal. Your current plan remains active until then.',
  };
  return <div className="space-y-7">
    <header><p className="text-sm font-medium text-lagoon">Your subscription</p><h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">Plan and billing</h1><p className="mt-2 text-sm text-ink/65">Manage your Hotelnearby plan, payment method and receipts.</p></header>

    {params.error && <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{params.error}</div>}
    {params.notice && noticeText[params.notice] && <div role="status" className="rounded-2xl border border-lagoon/20 bg-mist p-4 text-sm text-pine">{noticeText[params.notice]}</div>}
    {params.confirm_regular === '1' && subscription?.is_early_bird && <div className="rounded-2xl border border-saffron/40 bg-[#FFF9E8] p-4 text-sm text-ink"><p className="font-semibold">Confirm your regular monthly price</p><p className="mt-1 text-ink/70">Your early-bird year has ended. Choose the same plan below to confirm the regular monthly price. Your current access remains in place until its paid period ends.</p></div>}

    {subscription && <section className="rounded-3xl border border-pine/10 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex flex-wrap items-center gap-2"><Badge variant={subscription.status === 'active' ? 'success' : subscription.status === 'trialing' ? 'info' : subscription.status === 'past_due' ? 'warning' : 'neutral'}>{subscription.status.replace('_', ' ')}</Badge>{subscription.is_early_bird && <Badge variant="featured">Early bird</Badge>}</div><h2 className="mt-3 font-display text-xl font-semibold text-ink">{currentPlan?.name ?? 'Current plan'}</h2><p className="mt-1 text-sm text-ink/65">{subscription.status === 'trialing' ? `Trial ends ${dateLabel(subscription.trial_ends_at)}.` : `Paid access through ${dateLabel(subscription.current_period_end)}.`}</p>{subscription.is_early_bird && <p className="mt-1 text-xs text-ink/65">Early-bird pricing ends {dateLabel(subscription.early_bird_ends_at)}.</p>}</div>
        <div className="flex flex-wrap gap-2">{subscription.status === 'active' && !subscription.cancel_at_period_end && <form action={cancelSubscription}><Button type="submit" variant="outline">Cancel at period end</Button></form>}{subscription.status === 'active' && subscription.cancel_at_period_end && !(subscription.is_early_bird && subscription.early_bird_ends_at && Date.parse(subscription.early_bird_ends_at) <= Date.now()) && <form action={reactivateSubscription}><Button type="submit">Reactivate renewal</Button></form>}</div>
      </div>
      {transitions?.[0] && <p className="mt-4 rounded-xl bg-mist px-4 py-3 text-sm text-pine">A {transitions[0].transition_type.replace('_', ' ')} to {(plans ?? []).find((item) => item.id === transitions[0].new_plan_id)?.name ?? 'your selected plan'} is scheduled for {dateLabel(transitions[0].effective_at)}.</p>}
      {subscription.status === 'past_due' && <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900"><p>Your payment failed. Your five-day grace period is based on the end of the paid period. Update your saved payment method to avoid interruption.</p>{updatePaymentUrl && <a href={updatePaymentUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex rounded-lg bg-pine px-4 py-2 text-xs font-semibold text-white">Update payment method</a>}</div>}
      {subscription.status === 'cancelled' && currentAccess && <p className="mt-4 rounded-xl bg-mist px-4 py-3 text-sm text-pine">Your subscription has been cancelled, but you retain access until {dateLabel(subscription.current_period_end)}.</p>}
    </section>}

    <section className="space-y-4"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-2xl font-semibold text-ink">Choose your plan</h2><p className="mt-1 text-sm text-ink/65">Monthly billing. All prices are in Nigerian naira.</p></div>{earlyBirdPrice && <Badge variant="featured">Early-bird price available</Badge>}</div>
      <div className="grid gap-4 lg:grid-cols-2">{(plans ?? []).map((plan) => {
        const isCurrent = currentPlan?.id === plan.id;
        const price = earlyBirdPrice ? plan.early_bird_price_kobo : plan.regular_price_kobo;
        const canChange = subscription?.status === 'active' && !subscription.cancel_at_period_end && !isCurrent && Boolean(subscription.current_period_end && Date.parse(subscription.current_period_end) > Date.now());
        return <article key={plan.id} className={`rounded-3xl border bg-white p-5 sm:p-6 ${plan.featured_slots ? 'border-saffron/60 shadow-sm' : 'border-pine/10'}`}>
          <div className="flex items-start justify-between gap-3"><div><h3 className="font-display text-xl font-semibold text-ink">{plan.name}</h3><p className="mt-1 text-sm text-ink/65">{plan.tagline}</p></div>{plan.featured_slots && <Badge variant="featured">Featured</Badge>}{isCurrent && <Badge variant="success">Current</Badge>}</div>
          <div className="mt-5 flex items-end gap-2"><p className="font-display text-3xl font-semibold tabular-nums text-ink">{formatNaira(price)}</p><span className="pb-1 text-sm text-ink/65">/ month</span></div>
          {earlyBirdPrice && <p className="mt-1 text-xs text-ink/65">Regular price: <span className="line-through">{formatNaira(plan.regular_price_kobo)}</span>. Early-bird price applies for one year from your first payment.</p>}
          <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-mist/70 p-3 text-sm"><div><p className="text-xs text-ink/65">Listings</p><p className="font-semibold text-ink">Up to {plan.listing_limit}</p></div><div><p className="text-xs text-ink/65">Photos per listing</p><p className="font-semibold text-ink">Up to {plan.photo_limit}</p></div><div><p className="text-xs text-ink/65">AI uses / month</p><p className="font-semibold text-ink">{plan.ai_monthly_quota}</p></div><div><p className="text-xs text-ink/65">Analytics</p><p className="font-semibold text-ink">{plan.has_analytics ? 'Included' : 'Not included'}</p></div></div>
          <ul className="mt-5 space-y-2">{plan.features.map((feature) => <li key={feature} className="flex items-start gap-2 text-sm text-ink/70"><Check className="mt-0.5 h-4 w-4 shrink-0 text-lagoon" />{feature}</li>)}</ul>
          <div className="mt-6">{isCurrent && confirmingRegular ? <form action={initialiseRegularPayment.bind(null, plan.slug)}><Button type="submit" className="w-full">Confirm regular monthly price <ArrowRight className="h-4 w-4" /></Button></form> : isCurrent ? <Button className="w-full" disabled variant="secondary">Your current plan</Button> : canChange ? <form action={changePlan}><input type="hidden" name="plan_slug" value={plan.slug} /><Button type="submit" className="w-full">{Number(plan.priority_rank) > Number(currentPlan?.priority_rank ?? 0) ? 'Upgrade' : 'Downgrade'} at next renewal <ArrowRight className="h-4 w-4" /></Button></form> : canCheckout ? <form action={initialisePayment.bind(null, plan.slug)}><Button type="submit" className="w-full">{subscription?.status === 'trialing' ? 'Continue with this plan' : 'Continue to secure checkout'} <ArrowRight className="h-4 w-4" /></Button></form> : <p className="rounded-xl bg-mist px-3 py-2 text-center text-xs text-ink/65">Your current subscription is being managed above.</p>}</div>
        </article>;
      })}</div>
    </section>

    <section className="space-y-3"><div className="flex items-center gap-2"><ReceiptText className="h-5 w-5 text-lagoon"/><h2 className="font-display text-xl font-semibold text-ink">Payment history</h2></div>
      {(payments ?? []).length === 0 ? <div className="rounded-2xl border border-dashed border-pine/15 bg-white p-8 text-center"><CreditCard className="mx-auto h-7 w-7 text-ink/30"/><p className="mt-2 text-sm font-medium text-ink">No payments yet</p><p className="mt-1 text-xs text-ink/65">Your receipts will appear here after a successful payment.</p></div> : <div className="overflow-hidden rounded-2xl border border-pine/10 bg-white"><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-mist/70 text-xs text-ink/65"><tr><th className="px-4 py-3 font-medium">Date</th><th className="px-4 py-3 font-medium">Amount</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Refund</th><th className="px-4 py-3 font-medium">Reference</th><th className="px-4 py-3 font-medium">Receipt</th></tr></thead><tbody>{(payments ?? []).map((payment) => <tr key={payment.id} className="border-t border-pine/5"><td className="px-4 py-3">{dateLabel(payment.paid_at ?? payment.created_at)}</td><td className="px-4 py-3 font-semibold tabular-nums">{formatNaira(payment.amount_kobo)}</td><td className="px-4 py-3"><Badge variant={payment.status === 'success' ? 'success' : payment.flagged_reason ? 'danger' : payment.status === 'failed' ? 'warning' : 'info'}>{payment.flagged_reason ? 'flagged' : payment.status}</Badge></td><td className="px-4 py-3">{payment.refund_status ? <div><Badge variant={payment.refund_status === 'processed' ? 'success' : payment.refund_status === 'failed' ? 'danger' : 'warning'}>{payment.refund_status}</Badge>{payment.refund_amount_kobo !== null && <p className="mt-1 text-xs text-ink/60">{formatNaira(payment.refund_amount_kobo)}</p>}</div> : <span className="text-xs text-ink/40">—</span>}</td><td className="px-4 py-3 font-mono text-xs">{payment.paystack_reference}</td><td className="px-4 py-3"><details className="text-xs"><summary className="cursor-pointer font-semibold text-lagoon">View receipt</summary><div className="mt-2 min-w-52 rounded-xl border border-pine/10 bg-mist/50 p-3"><p className="font-semibold text-ink">Hotelnearby payment receipt</p><p className="mt-1 text-ink/65">{dateLabel(payment.paid_at ?? payment.created_at)}</p><p className="mt-2 text-ink/65">Reference</p><p className="break-all font-mono text-ink">{payment.paystack_reference}</p><p className="mt-2 text-ink/65">Amount paid</p><p className="font-semibold text-ink">{formatNaira(payment.amount_kobo)}</p><p className="mt-2 text-ink/65">Status: {payment.status}</p>{payment.refund_status && <><p className="mt-2 text-ink/65">Refund status: {payment.refund_status}</p>{payment.refund_amount_kobo !== null && <p className="font-semibold text-ink">Refund amount: {formatNaira(payment.refund_amount_kobo)}</p>}{payment.refund_reference && <p className="break-all text-ink/65">Refund reference: {payment.refund_reference}</p>}</>}{payment.flagged_reason && <p className="mt-2 text-red-700">This payment needs review.</p>}</div></details></td></tr>)}</tbody></table></div></div>}
    </section>
    <p className="text-xs leading-5 text-ink/65">Plan changes take effect at your next renewal. There is no mid-cycle proration or extra charge for a scheduled upgrade; your current plan remains available through the paid period. Paystack supports recurring card and Nigerian direct-debit subscriptions.</p>
    <p className="text-xs text-ink/65">Need help? <Link href="/contact" className="font-semibold text-lagoon">Contact Hotelnearby</Link>.</p>
  </div>;
}
