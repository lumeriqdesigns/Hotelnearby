import type { Metadata } from 'next';
import { BreadcrumbJsonLd } from '@/components/public/breadcrumb-jsonld';
import Link from 'next/link';
import { ArrowRight, Check, Minus } from 'lucide-react';
import { PageContainer } from '@/components/layout/page-container';
import { SectionHeading } from '@/components/layout/section-heading';
import { GlassCard } from '@/components/ui/glass-card';
import { Button } from '@/components/ui/button';
import { createPublicClient } from '@/lib/supabase/public';
import { createClient } from '@/lib/supabase/server';

export const revalidate = 60;
export const metadata: Metadata = {
  title: 'Provider plans and pricing',
  description: 'Compare Hotelnearby provider plans, listing limits and included tools. Start with a 14-day free trial.',
  alternates: { canonical: '/pricing' },
  openGraph: { title: 'Hotelnearby pricing', description: 'Choose a plan for your accommodation business.', url: '/pricing', type: 'website', images: [{ url: '/og?title=Hotelnearby%20provider%20plans&description=Plans%20for%20accommodation%20businesses', width: 1200, height: 630, alt: 'Hotelnearby provider plans' }] },
  twitter: { card: 'summary_large_image', title: 'Hotelnearby pricing', description: 'Choose a plan for your accommodation business.', images: ['/og?title=Hotelnearby%20provider%20plans&description=Plans%20for%20accommodation%20businesses'] },
};

function money(kobo: number) { return `₦${(kobo / 100).toLocaleString('en-NG')}`; }

export default async function PricingPage() {
  const publicClient = createPublicClient();
  const [{ data: plans, error }, { data: earlyBird }, { data: towns }] = await Promise.all([
    publicClient.from('plans').select('id,slug,name,tagline,regular_price_kobo,early_bird_price_kobo,listing_limit,photo_limit,ai_monthly_quota,featured_slots,has_analytics,features,sort_order').eq('is_active', true).order('sort_order'),
    publicClient.rpc('early_bird_available'),
    publicClient.from('locations').select('name').eq('is_active', true).order('sort_order').limit(3),
  ]);
  const authClient = await createClient();
  const { data: { user } } = await authClient.auth.getUser();
  const offerOpen = earlyBird.data === true;
  const activePlans = plans ?? [];
  const allFeatures = Array.from(new Set(activePlans.flatMap((plan) => plan.features ?? [])));

  return <> <BreadcrumbJsonLd items={[{ name: 'Home', path: '/' }, { name: 'Pricing', path: '/pricing' }]} /> <PageContainer className="py-14 sm:py-20">
    <div className="mx-auto max-w-3xl text-center"><p className="text-sm font-semibold text-lagoon">For accommodation providers</p><h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">Plans that fit the way you work.</h1><p className="mt-5 text-lg leading-8 text-ink/65">Choose how you want your property to appear on Hotelnearby. Every plan starts with time to set up your listing and see how things work.</p></div>

    {error ? <div role="status" className="mx-auto mt-10 max-w-3xl rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">We could not load plan details just now. Please try again shortly.</div> : activePlans.length === 0 ? <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-pine/10 bg-mist p-8 text-center"><h2 className="font-display text-2xl font-semibold">Plans are being updated.</h2><p className="mt-2 text-sm text-ink/65">Please check back soon, or contact us if you would like help getting started.</p><Link href="/contact" className="mt-4 inline-block font-semibold text-lagoon underline">Contact us</Link></div> : <>
      <div className="mx-auto mt-10 grid max-w-5xl gap-5 md:grid-cols-2">{activePlans.map((plan) => {
        const featured = plan.slug === 'featured' || plan.featured_slots;
        const price = offerOpen ? plan.early_bird_price_kobo : plan.regular_price_kobo;
        const href = user ? `/provider/billing?plan=${encodeURIComponent(plan.slug)}` : `/register?plan=${encodeURIComponent(plan.slug)}`;
        return <GlassCard key={plan.id} className={`relative flex flex-col rounded-3xl p-6 sm:p-8 ${featured ? 'border-2 border-lagoon bg-mist shadow-xl' : 'bg-white/80'}`}>
          {featured && <span className="absolute right-6 top-6 rounded-full bg-pine px-3 py-1 text-xs font-bold text-white">Featured</span>}
          <p className="text-sm font-semibold text-lagoon">{plan.name}</p><h2 className="mt-2 max-w-[75%] font-display text-3xl font-semibold text-ink">{plan.tagline || `A ${plan.name.toLowerCase()} plan for your property`}</h2>
          <div className="mt-7"><p className="text-sm text-ink/65">Per month</p><div className="mt-1 flex flex-wrap items-baseline gap-2"><span className="font-display text-4xl font-semibold text-ink">{money(price)}</span>{offerOpen && <span className="text-base text-ink/65 line-through">{money(plan.regular_price_kobo)}</span>}</div>{offerOpen && <p className="mt-2 text-sm font-semibold text-lagoon">20% off for your first year</p>}</div>
          <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-mist p-4 text-sm"><div><p className="text-ink/65">Listings</p><p className="mt-1 font-semibold text-ink">Up to {plan.listing_limit}</p></div><div><p className="text-ink/65">Photos per listing</p><p className="mt-1 font-semibold text-ink">Up to {plan.photo_limit}</p></div><div><p className="text-ink/65">AI help</p><p className="mt-1 font-semibold text-ink">{plan.ai_monthly_quota.toLocaleString('en-NG')} / month</p></div><div><p className="text-ink/65">Analytics</p><p className="mt-1 font-semibold text-ink">{plan.has_analytics ? 'Included' : 'Not included'}</p></div></div>
          <ul className="my-7 flex-1 space-y-3">{(plan.features ?? []).map((feature) => <li key={feature} className="flex items-start gap-3 text-sm leading-6 text-ink/75"><Check className="mt-1 h-4 w-4 shrink-0 text-lagoon"/>{feature}</li>)}</ul>
          <Button asChild size="lg" className={featured ? 'bg-pine text-white' : ''}><Link href={href}>{user ? 'Continue to billing' : 'Start free trial'} <ArrowRight className="h-4 w-4"/></Link></Button>
        </GlassCard>;
      })}</div>
      <p className="mt-7 text-center text-sm font-semibold text-pine">14-day free trial, once per person, no card needed.</p>

      <section className="mx-auto mt-16 max-w-5xl"><SectionHeading title="Compare plan features" description="The limits and features below come from the current plan settings."/><div className="mt-6 overflow-x-auto rounded-2xl border border-pine/10 bg-white"><table className="w-full min-w-[560px] border-collapse text-left text-sm"><thead className="bg-mist"><tr><th className="px-5 py-4 font-semibold text-ink">Included</th>{activePlans.map((plan) => <th key={plan.id} className="px-5 py-4 font-semibold text-ink">{plan.name}</th>)}</tr></thead><tbody><tr className="border-t border-pine/10"><th className="px-5 py-4 font-medium text-ink/70">Listings</th>{activePlans.map((plan) => <td key={plan.id} className="px-5 py-4 text-ink/75">{plan.listing_limit}</td>)}</tr><tr className="border-t border-pine/10"><th className="px-5 py-4 font-medium text-ink/70">Photos per listing</th>{activePlans.map((plan) => <td key={plan.id} className="px-5 py-4 text-ink/75">{plan.photo_limit}</td>)}</tr><tr className="border-t border-pine/10"><th className="px-5 py-4 font-medium text-ink/70">AI uses per month</th>{activePlans.map((plan) => <td key={plan.id} className="px-5 py-4 text-ink/75">{plan.ai_monthly_quota}</td>)}</tr><tr className="border-t border-pine/10"><th className="px-5 py-4 font-medium text-ink/70">Featured placement</th>{activePlans.map((plan) => <td key={plan.id} className="px-5 py-4">{plan.featured_slots ? <Check className="h-4 w-4 text-lagoon"/> : <Minus className="h-4 w-4 text-ink/30"/>}</td>)}</tr><tr className="border-t border-pine/10"><th className="px-5 py-4 font-medium text-ink/70">Analytics</th>{activePlans.map((plan) => <td key={plan.id} className="px-5 py-4">{plan.has_analytics ? <Check className="h-4 w-4 text-lagoon"/> : <Minus className="h-4 w-4 text-ink/30"/>}</td>)}</tr>{allFeatures.map((feature) => <tr key={feature} className="border-t border-pine/10"><th className="px-5 py-4 font-medium text-ink/70">{feature}</th>{activePlans.map((plan) => <td key={plan.id} className="px-5 py-4">{plan.features.includes(feature) ? <Check className="h-4 w-4 text-lagoon"/> : <Minus className="h-4 w-4 text-ink/30"/>}</td>)}</tr>)}</tbody></table></div></section>
    </>}

    <section className="mx-auto mt-16 max-w-4xl"><SectionHeading title="Questions about plans"/><div className="mt-6 grid gap-4 sm:grid-cols-2">{[
      ['What happens after the trial?','Your trial lasts 14 days. Before it ends, choose a paid plan to keep your provider tools and public listings active. If you do not continue, your subscription access ends and your listings are no longer shown publicly.'],
      ['How does the early-bird offer work?','When the offer is open and places remain, eligible new providers can get 20% off the regular plan price for their first year. The offer is applied according to the current early-bird settings and your first paid subscription date.'],
      ['Can I cancel?','You can manage cancellation from your provider billing page. If your plan is set to cancel at the end of its paid period, access continues until that period ends.'],
      ['What if a payment fails?','A failed payment may place a subscription into a short grace period. Update your payment method from billing to avoid interruption. The current system allows five days of access while a past-due payment is resolved.'],
      ['What does the AI help with?','The listing assistant can help you draft or improve your property description. Your monthly use allowance depends on the plan you choose.'],
      ['How do guests contact my hotel?','Guests can browse your public listing and use the contact details or enquiry options shown there. You handle availability, booking and payment directly with them.'],
      ['Which towns are live?','Hotelnearby is starting with Ilorin, Offa and Omu-Aran in Kwara State. The directory will show the towns that are active.'],
    ].map(([question, answer]) => <article key={question} className="rounded-2xl border border-pine/10 bg-white p-5"><h3 className="font-semibold text-ink">{question}</h3><p className="mt-2 text-sm leading-6 text-ink/65">{answer}</p></article>)}</div><p className="mt-6 text-sm text-ink/65">Need help choosing? <Link href="/contact" className="font-semibold text-lagoon underline underline-offset-4">Send us a message</Link>. {towns?.length ? `Current launch towns: ${towns.map((town) => town.name).join(', ')}.` : ''}</p></section>
  </PageContainer> </>;
}
