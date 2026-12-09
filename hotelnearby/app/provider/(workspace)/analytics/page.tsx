import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, BarChart3, Eye, LockKeyhole, MessageCircle, MousePointerClick, Share2, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/server';
import { hasSubscriptionAccess } from '@/lib/billing/access';

type SearchParams = Promise<{ days?: string }>;
type EventRow = { listing_id: string; event_type: 'view' | 'call' | 'whatsapp' | 'share'; total: number };
const periods = [7, 30, 90] as const;
const formatNumber = (value: number) => new Intl.NumberFormat('en-NG').format(value);

export default async function ProviderAnalyticsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const days = periods.includes(Number(params.days) as (typeof periods)[number]) ? Number(params.days) : 30;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: sub } = await supabase.from('subscriptions').select('plan_id,status,trial_ends_at,current_period_end').eq('provider_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
  const { data: plan } = sub ? await supabase.from('plans').select('has_analytics,name').eq('id', sub.plan_id).maybeSingle() : { data: null };
  const entitled = Boolean(plan?.has_analytics && hasSubscriptionAccess(sub));

  if (!entitled) return <div className="mx-auto max-w-3xl space-y-6">
    <div><p className="text-sm font-medium text-lagoon">Measure what matters</p><h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">Listing analytics</h1><p className="mt-2 text-sm text-ink/65">Understand how guests discover and interact with your properties.</p></div>
    <section className="overflow-hidden rounded-3xl border border-pine/10 bg-white">
      <div className="grid gap-6 p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8"><div><span className="inline-flex items-center gap-2 rounded-full bg-mist px-3 py-1.5 text-xs font-semibold text-pine"><LockKeyhole className="h-3.5 w-3.5" />Featured benefit</span><h2 className="mt-4 font-display text-2xl font-semibold text-ink">Turn listing visits into useful insight</h2><p className="mt-2 max-w-xl text-sm leading-6 text-ink/65">Upgrade to Featured to see real listing activity and understand which properties are attracting attention.</p><Button asChild className="mt-5"><Link href="/provider/billing">Explore Featured <ArrowRight className="h-4 w-4" /></Link></Button></div><div className="hidden h-28 w-28 place-items-center rounded-3xl bg-mist text-pine sm:grid"><BarChart3 className="h-12 w-12" /></div></div>
      <div className="grid gap-px border-t border-pine/10 bg-pine/10 sm:grid-cols-2"><div className="bg-white p-5"><Eye className="h-5 w-5 text-lagoon" /><h3 className="mt-3 text-sm font-semibold text-ink">Listing performance</h3><p className="mt-1 text-xs leading-5 text-ink/65">Views and visitor interest for each property.</p></div><div className="bg-white p-5"><MousePointerClick className="h-5 w-5 text-lagoon" /><h3 className="mt-3 text-sm font-semibold text-ink">Guest actions</h3><p className="mt-1 text-xs leading-5 text-ink/65">Call taps, WhatsApp taps, shares and enquiries.</p></div><div className="bg-white p-5"><TrendingUp className="h-5 w-5 text-lagoon" /><h3 className="mt-3 text-sm font-semibold text-ink">Enquiry conversion</h3><p className="mt-1 text-xs leading-5 text-ink/65">See how often listing views lead to enquiries.</p></div><div className="bg-white p-5"><BarChart3 className="h-5 w-5 text-lagoon" /><h3 className="mt-3 text-sm font-semibold text-ink">7, 30 and 90 day views</h3><p className="mt-1 text-xs leading-5 text-ink/65">Compare recent activity with longer-term trends.</p></div></div>
    </section>
  </div>;

  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  const [{ data: listings, error: listingsError }, { data: enquiries, error: enquiriesError }, rpcResults] = await Promise.all([
    supabase.from('listings').select('id,title,status').eq('provider_id', user.id).order('title'),
    supabase.from('enquiries').select('listing_id,created_at').eq('provider_id', user.id).gte('created_at', since),
    Promise.all(periods.map(async (period) => {
      const { data, error } = await supabase.rpc('provider_event_counts', { p_days: period });
      return { period, data: (data ?? []) as EventRow[], error };
    })),
  ]);
  const rpcErrors = rpcResults.filter((result) => result.error);
  const selectedResult = rpcResults.find((result) => result.period === days);
  const analyticsAvailable = Boolean(selectedResult && !selectedResult.error && !enquiriesError && !listingsError);
  const eventsByPeriod = new Map<number, EventRow[]>(rpcResults.map((result) => [result.period, result.data]));
  const selectedEvents = analyticsAvailable ? eventsByPeriod.get(days) ?? [] : [];
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const listingRows = (listings ?? []).map((listing) => {
    const values = { view: 0, call: 0, whatsapp: 0, share: 0, enquiries: 0 };
    for (const event of selectedEvents) if (event.listing_id === listing.id) values[event.event_type] += Number(event.total);
    for (const enquiry of enquiries ?? []) if (enquiry.listing_id === listing.id && new Date(enquiry.created_at).getTime() >= cutoff) values.enquiries += 1;
    const conversion = values.view > 0 ? (values.enquiries / values.view) * 100 : 0;
    return { ...listing, ...values, conversion };
  });
  const totals = listingRows.reduce((sum, row) => ({ view: sum.view + row.view, call: sum.call + row.call, whatsapp: sum.whatsapp + row.whatsapp, share: sum.share + row.share, enquiries: sum.enquiries + row.enquiries }), { view: 0, call: 0, whatsapp: 0, share: 0, enquiries: 0 });
  const totalConversion = totals.view > 0 ? (totals.enquiries / totals.view) * 100 : 0;
  const chartRows = [...listingRows].sort((a, b) => b.view - a.view).slice(0, 8);
  const chartMax = Math.max(1, ...chartRows.map((row) => row.view));
  const chartWidth = 560;
  const chartHeight = Math.max(90, chartRows.length * 38 + 12);

  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-medium text-lagoon">Understand guest interest</p><h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">Analytics</h1><p className="mt-2 text-sm text-ink/65">Real activity across your listings, not estimates.</p></div><div className="flex items-center gap-1 rounded-xl border border-pine/10 bg-white p-1" aria-label="Analytics date range">{periods.map((period) => <Link key={period} href={`/provider/analytics?days=${period}`} aria-current={days === period ? 'page' : undefined} className={`rounded-lg px-3 py-2 text-xs font-semibold ${days === period ? 'bg-pine text-white' : 'text-ink/65 hover:bg-mist hover:text-pine'}`}>{period} days</Link>)}</div></div>

    {(rpcErrors.length > 0 || enquiriesError || listingsError) && <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Some analytics could not be loaded. Please refresh in a moment; unavailable metrics are shown as unavailable, not estimates.</div>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {[
        { label: 'Listing views', value: totals.view, icon: Eye },
        { label: 'Call taps', value: totals.call, icon: MousePointerClick },
        { label: 'WhatsApp taps', value: totals.whatsapp, icon: MessageCircle },
        { label: 'Shares', value: totals.share, icon: Share2 },
        { label: 'Enquiries', value: totals.enquiries, icon: MessageCircle },
      ].map(({ label, value, icon: Icon }) => <div key={label} className="rounded-2xl border border-pine/10 bg-white p-4"><div className="flex items-center justify-between gap-2"><p className="text-xs font-medium text-ink/65">{label}</p><Icon className="h-4 w-4 text-lagoon" /></div><p className="mt-3 font-display text-3xl font-semibold tabular-nums text-ink">{analyticsAvailable ? formatNumber(value) : '—'}</p></div>)}
    </div>
    <p className="-mt-3 text-xs leading-5 text-ink/65">Views are counted once per visitor per day and exclude your own visits.</p>

    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <section className="rounded-3xl border border-pine/10 bg-white p-5 sm:p-6"><div className="flex items-start justify-between gap-3"><div><h2 className="font-display text-lg font-semibold text-ink">Views by listing</h2><p className="mt-1 text-xs text-ink/65">Top properties · last {days} days</p></div><Eye className="h-5 w-5 text-lagoon" /></div>
        {!analyticsAvailable ? <div className="mt-5 rounded-2xl bg-mist/60 px-4 py-8 text-center text-sm text-ink/65">Listing views are temporarily unavailable.</div> : chartRows.length ? <svg className="mt-5 h-auto w-full overflow-visible" viewBox={`0 0 ${chartWidth} ${chartHeight}`} role="img" aria-label={`Horizontal bar chart of listing views over ${days} days`}>
          {chartRows.map((row, index) => { const y = index * 38 + 3; const width = Math.max(row.view > 0 ? 3 : 0, (row.view / chartMax) * 340); return <g key={row.id}><text x="0" y={y + 12} fill="currentColor" className="fill-ink" fontSize="11">{row.title.length > 27 ? `${row.title.slice(0, 26)}…` : row.title}</text><rect x="0" y={y + 18} width="340" height="8" rx="4" className="fill-mist" /><rect x="0" y={y + 18} width={width} height="8" rx="4" className="fill-lagoon" /><text x="352" y={y + 25} fill="currentColor" className="fill-ink" fontSize="11" fontWeight="600">{formatNumber(row.view)}</text></g>; })}
        </svg> : <div className="mt-5 rounded-2xl bg-mist/60 px-4 py-8 text-center text-sm text-ink/65">No listing views recorded in this period yet.</div>}
      </section>
      <section className="rounded-3xl border border-pine/10 bg-white p-5 sm:p-6"><div className="flex items-start justify-between gap-3"><div><h2 className="font-display text-lg font-semibold text-ink">Enquiry conversion</h2><p className="mt-1 text-xs text-ink/65">Enquiries per 100 listing views</p></div><TrendingUp className="h-5 w-5 text-lagoon" /></div><p className="mt-5 font-display text-5xl font-semibold tabular-nums text-ink">{analyticsAvailable ? <>{totalConversion.toFixed(1)}<span className="ml-1 text-2xl text-ink/65">%</span></> : '—'}</p><p className="mt-2 text-sm text-ink/65">{analyticsAvailable ? `${formatNumber(totals.enquiries)} enquiries from ${formatNumber(totals.view)} views over ${days} days.` : 'Conversion data is temporarily unavailable.'}</p>{analyticsAvailable && <div className="mt-6 h-2 overflow-hidden rounded-full bg-mist"><div className="h-full rounded-full bg-lagoon" style={{ width: `${Math.min(100, totalConversion)}%` }} /></div>}<p className="mt-2 text-[11px] text-ink/65">Calculated from recorded views and enquiries for the selected period.</p></section>
    </div>

    <section className="overflow-hidden rounded-3xl border border-pine/10 bg-white"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-pine/10 px-5 py-4 sm:px-6"><div><h2 className="font-display text-lg font-semibold text-ink">Listing performance</h2><p className="mt-1 text-xs text-ink/65">Per-listing activity · last {days} days</p></div><span className="rounded-full bg-mist px-3 py-1 text-xs font-semibold text-pine">{listingRows.length} listings</span></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-mist/55 text-[11px] uppercase tracking-wide text-ink/65"><tr><th className="px-5 py-3 font-semibold">Listing</th><th className="px-3 py-3 text-right font-semibold">Views</th><th className="px-3 py-3 text-right font-semibold">Calls</th><th className="px-3 py-3 text-right font-semibold">WhatsApp</th><th className="px-3 py-3 text-right font-semibold">Shares</th><th className="px-3 py-3 text-right font-semibold">Enquiries</th><th className="px-5 py-3 text-right font-semibold">Per 100 views</th></tr></thead><tbody className="divide-y divide-pine/10">{listingRows.map((row) => <tr key={row.id} className="hover:bg-mist/25"><td className="max-w-[260px] px-5 py-4"><Link href={`/provider/listings/${row.id}`} className="font-semibold text-ink hover:text-lagoon">{row.title}</Link><span className="mt-1 block text-[11px] capitalize text-ink/65">{row.status}</span></td><td className="px-3 py-4 text-right tabular-nums text-ink">{analyticsAvailable ? formatNumber(row.view) : '—'}</td><td className="px-3 py-4 text-right tabular-nums text-ink">{analyticsAvailable ? formatNumber(row.call) : '—'}</td><td className="px-3 py-4 text-right tabular-nums text-ink">{analyticsAvailable ? formatNumber(row.whatsapp) : '—'}</td><td className="px-3 py-4 text-right tabular-nums text-ink">{analyticsAvailable ? formatNumber(row.share) : '—'}</td><td className="px-3 py-4 text-right tabular-nums text-ink">{analyticsAvailable ? formatNumber(row.enquiries) : '—'}</td><td className="px-5 py-4 text-right font-semibold tabular-nums text-pine">{analyticsAvailable ? `${row.conversion.toFixed(1)}%` : '—'}</td></tr>)}{!listingRows.length && <tr><td colSpan={7} className="px-5 py-12 text-center text-sm text-ink/65">You have no listings to report on yet.</td></tr>}</tbody></table></div>
    </section>
  </div>;
}
