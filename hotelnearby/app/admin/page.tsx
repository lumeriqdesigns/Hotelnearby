import { requireAdmin } from '@/lib/admin/auth';
import { AdminPage, Panel, Stat, DataTable, Cell, Empty } from './components';
import Link from 'next/link';
import { formatNaira } from '@/lib/money';

export default async function AdminOverview() {
  const { supabase } = await requireAdmin();
  const now = new Date(); const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const lastStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString();
  const lastEnd = monthStart; const weekDate = new Date(now); weekDate.setUTCHours(0,0,0,0); weekDate.setUTCDate(weekDate.getUTCDate() - ((weekDate.getUTCDay()+6)%7)); const weekStart = weekDate.toISOString(); const reviewCutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  const [providers, review, enquiries, activeSubs, trialSubs, failedEmails, oldReview, pastDue, spamNow, spamBefore, currentRevenue, previousRevenue] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'provider').gte('created_at', sevenDaysAgo),
    supabase.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('enquiries').select('id', { count: 'exact', head: true }).gte('created_at', weekStart),
    supabase.from('subscriptions').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    supabase.from('subscriptions').select('id', { count: 'exact', head: true }).eq('status', 'trialing'),
    supabase.from('email_outbox').select('id', { count: 'exact', head: true }).eq('status', 'failed'),
    supabase.from('listings').select('id,title,updated_at').eq('status', 'pending').lt('updated_at', reviewCutoff).order('updated_at', { ascending: true }).limit(8),
    supabase.from('subscriptions').select('id,provider_id,current_period_end').eq('status', 'past_due').limit(8),
    supabase.from('enquiries').select('id', { count: 'exact', head: true }).eq('status', 'spam').gte('created_at', weekStart),
    supabase.from('enquiries').select('id', { count: 'exact', head: true }).eq('status', 'spam').gte('created_at', new Date(new Date(weekStart).getTime() - 7 * 86400000).toISOString()).lt('created_at', weekStart),
    supabase.rpc('admin_revenue_kobo', { p_from: monthStart, p_to: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString() }),
    supabase.rpc('admin_revenue_kobo', { p_from: lastStart, p_to: lastEnd }),
  ]);
  const revenue = currentRevenue.data ?? 0;
  const lastRevenue = previousRevenue.data ?? 0;
  const spamSpike = (spamNow.count ?? 0) >= 5 && (spamNow.count ?? 0) > Math.max(2, (spamBefore.count ?? 0) * 2);
  return <AdminPage title="Overview" description="A concise view of marketplace activity and items that need attention.">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Stat label="New providers · 7 days" value={providers.count ?? 0}/><Stat label="Listings waiting for review" value={review.count ?? 0}/><Stat label="Enquiries · this week" value={enquiries.count ?? 0}/><Stat label="Active subscriptions" value={activeSubs.count ?? 0}/><Stat label="Trialing subscriptions" value={trialSubs.count ?? 0}/><Stat label="Revenue · this month" value={formatNaira(revenue)}/><Stat label="Revenue · last month" value={formatNaira(lastRevenue)}/><Stat label="Failed emails" value={failedEmails.count ?? 0}/></div>
    <Panel title="Needs attention" className="mt-6"><div className="space-y-3 text-sm">{(oldReview.data ?? []).map(x => <Link key={x.id} href={`/admin/listings/${x.id}`} className="flex flex-wrap justify-between gap-2 rounded-xl bg-amber-50 px-4 py-3 text-amber-950"><span>Listing in review over 48 hours: <b>{x.title}</b></span><span>{new Date(x.updated_at).toLocaleDateString('en-NG')}</span></Link>)}{(pastDue.data ?? []).map(x => <Link key={x.id} href={`/admin/providers/${x.provider_id}`} className="block rounded-xl bg-rose-50 px-4 py-3 text-rose-900">Past-due subscription · provider {x.provider_id.slice(0, 8)}</Link>)}{spamSpike && <Link href="/admin/enquiries?status=spam" className="block rounded-xl bg-amber-50 px-4 py-3 text-amber-950">Spam enquiries have spiked this week ({spamNow.count ?? 0} vs {spamBefore.count ?? 0} in the previous week).</Link>}{!oldReview.data?.length && !pastDue.data?.length && !spamSpike && <Empty>Nothing urgent at the moment.</Empty>}</div></Panel>
    <Panel title="Recent review queue" className="mt-6"><DataTable headers={['Listing','Submitted','Action']}>{(await supabase.from('listings').select('id,title,updated_at').eq('status','pending').order('updated_at',{ascending:true}).limit(6)).data?.map(x=><tr key={x.id}><Cell>{x.title}</Cell><Cell>{new Date(x.updated_at).toLocaleString('en-NG')}</Cell><Cell><Link className="font-semibold text-lagoon" href={`/admin/listings/${x.id}`}>Review</Link></Cell></tr>)}</DataTable></Panel>
  </AdminPage>;
}
