import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin/auth';
import { AdminPage, Panel, Stat, DataTable, Cell, Submit } from '../../components';
import { setProviderFlags } from '../../actions';

export default async function ProviderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await requireAdmin(); const { id } = await params;
  const [{ data: profile }, { data: business }, { data: listings }, { data: subscriptions }, { count: enquiryCount }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id',id).maybeSingle(),
    supabase.from('providers').select('*').eq('id',id).maybeSingle(),
    supabase.from('listings').select('id,title,status,created_at').eq('provider_id',id).order('created_at',{ascending:false}),
    supabase.from('subscriptions').select('*').eq('provider_id',id).order('created_at',{ascending:false}),
    supabase.from('enquiries').select('id',{count:'exact',head:true}).eq('provider_id',id),
  ]);
  if (!profile) notFound();
  const subscription = subscriptions?.[0] ?? null;
  const planIds = [...new Set((subscriptions ?? []).map(s => s.plan_id))];
  const [{ data: payments }, { data: plans }] = await Promise.all([
    supabase.from('payments').select('id,amount_kobo,status,paid_at,paystack_reference').eq('provider_id',id).order('created_at',{ascending:false}).limit(30),
    supabase.from('plans').select('id,name').in('id', planIds.length ? planIds : ['00000000-0000-0000-0000-000000000000']),
  ]);
  const planMap = new Map((plans ?? []).map(p => [p.id, p.name]));
  return <AdminPage title={business?.business_name || profile.full_name || profile.email} description="Provider profile, business details, listing activity and billing history.">
    <div className="grid gap-3 sm:grid-cols-3"><Stat label="Enquiries received" value={enquiryCount ?? 0}/><Stat label="Listings" value={listings?.length ?? 0}/><Stat label="Current subscription" value={subscription?.status ?? 'None'} hint={(subscription && planMap.get(subscription.plan_id)) ?? 'No current plan'}/></div>
    <div className="mt-6 grid gap-5 lg:grid-cols-2"><Panel title="Profile"><dl className="grid grid-cols-2 gap-4 text-sm"><div><dt className="text-slate-500">Name</dt><dd className="mt-1 font-medium">{profile.full_name ?? '—'}</dd></div><div><dt className="text-slate-500">Email</dt><dd className="mt-1 font-medium">{profile.email}</dd></div><div><dt className="text-slate-500">Phone</dt><dd className="mt-1 font-medium">{profile.phone ?? '—'}</dd></div><div><dt className="text-slate-500">Account</dt><dd className="mt-1 font-medium">{profile.status}</dd></div><div><dt className="text-slate-500">Joined</dt><dd className="mt-1 font-medium">{new Date(profile.created_at).toLocaleDateString('en-NG')}</dd></div></dl></Panel><Panel title="Business"><dl className="grid grid-cols-2 gap-4 text-sm"><div><dt className="text-slate-500">Business name</dt><dd className="mt-1 font-medium">{business?.business_name ?? '—'}</dd></div><div><dt className="text-slate-500">Verified</dt><dd className="mt-1 font-medium">{business?.is_verified ? 'Yes' : 'No'}</dd></div><div><dt className="text-slate-500">Phone</dt><dd className="mt-1 font-medium">{business?.contact_phone ?? '—'}</dd></div><div><dt className="text-slate-500">WhatsApp</dt><dd className="mt-1 font-medium">{business?.whatsapp_number ?? '—'}</dd></div><div className="col-span-2"><dt className="text-slate-500">Address</dt><dd className="mt-1 font-medium">{business?.address ?? '—'}</dd></div></dl></Panel></div>
    <Panel title="Account controls" className="mt-5"><form action={setProviderFlags} className="grid gap-4 sm:grid-cols-2"><input type="hidden" name="provider_id" value={id}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_verified" defaultChecked={business?.is_verified ?? false}/> Verified business</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="suspended" defaultChecked={profile.status==='suspended'}/> Suspend account</label><div className="sm:col-span-2"><Submit>Save provider status</Submit></div></form></Panel>
    <Panel title="Internal notes" className="mt-5"><p className="text-sm text-slate-600">Internal notes are not enabled yet. I have not created an `admin_notes` table or stored notes. This needs your approval before adding the requested database table.</p></Panel>
    <Panel title="Listings" className="mt-5"><DataTable headers={['Listing','Status','Created']}>{listings?.map(x=><tr key={x.id}><Cell>{x.title}</Cell><Cell>{x.status}</Cell><Cell>{new Date(x.created_at).toLocaleDateString('en-NG')}</Cell></tr>)}</DataTable></Panel>
    <Panel title="Subscription" className="mt-5">{subscription ? <dl className="grid gap-3 text-sm sm:grid-cols-3"><div><dt className="text-slate-500">Plan</dt><dd className="font-semibold">{planMap.get(subscription.plan_id) ?? '—'}</dd></div><div><dt className="text-slate-500">Status</dt><dd className="font-semibold">{subscription.status}</dd></div><div><dt className="text-slate-500">Current period ends</dt><dd className="font-semibold">{subscription.current_period_end ? new Date(subscription.current_period_end).toLocaleDateString('en-NG') : '—'}</dd></div></dl> : <p className="text-sm text-slate-500">No subscription record.</p>}</Panel>
    <Panel title="Subscription history" className="mt-5"><DataTable headers={['Plan','Status','Early bird','Period end','Created']}>{subscriptions?.map(x=><tr key={x.id}><Cell>{planMap.get(x.plan_id)??'—'}</Cell><Cell>{x.status}</Cell><Cell>{x.is_early_bird?'Yes':'No'}</Cell><Cell>{x.current_period_end?new Date(x.current_period_end).toLocaleDateString('en-NG'):'—'}</Cell><Cell>{new Date(x.created_at).toLocaleDateString('en-NG')}</Cell></tr>)}</DataTable></Panel>
    <Panel title="Recent payments" className="mt-5"><DataTable headers={['Reference','Amount (kobo)','Status','Paid']}>{payments?.map(x=><tr key={x.id}><Cell>{x.paystack_reference}</Cell><Cell>{x.amount_kobo.toLocaleString('en-NG')}</Cell><Cell>{x.status}</Cell><Cell>{x.paid_at ? new Date(x.paid_at).toLocaleString('en-NG') : '—'}</Cell></tr>)}</DataTable></Panel>
  </AdminPage>;
}
