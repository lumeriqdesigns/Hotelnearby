import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowUpRight, Mail, MessageSquareText, Phone, Search, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/server';
import { updateEnquiryStatus } from './actions';
import { EnquiryReadMarker } from './read-marker';
import { EnquiryReplyAssist } from '@/components/provider/enquiries/reply-assist';

type Status = 'new' | 'contacted' | 'closed' | 'spam';
type SearchParams = Promise<{ status?: string; q?: string; listing?: string; id?: string }>;
const tabs: { label: string; value: 'all' | Status }[] = [
  { label: 'All', value: 'all' }, { label: 'New', value: 'new' }, { label: 'Contacted', value: 'contacted' },
  { label: 'Closed', value: 'closed' }, { label: 'Spam', value: 'spam' },
];
const dateTime = (value: string) => new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
const dateOnly = (value: string) => new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(new Date(`${value}T00:00:00`));

export default async function ProviderEnquiriesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const status = tabs.some((tab) => tab.value === params.status) ? params.status! : 'all';
  const query = (params.q ?? '').trim().slice(0, 80);
  const listingFilter = params.listing ?? '';
  const selectedId = params.id ?? '';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: listings }, { data: allRows }, { data: selected }] = await Promise.all([
    supabase.from('listings').select('id,title').eq('provider_id', user.id).order('title'),
    supabase.from('enquiries').select('id,listing_id,visitor_name,visitor_phone,visitor_email,message,check_in,check_out,guests,status,read_at,created_at')
      .eq('provider_id', user.id).order('created_at', { ascending: false }),
    selectedId ? supabase.from('enquiries').select('id,listing_id,visitor_name,visitor_phone,visitor_email,message,check_in,check_out,guests,status,read_at,created_at').eq('id', selectedId).eq('provider_id', user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const listingById = new Map((listings ?? []).map((listing) => [listing.id, listing.title]));
  const counts = Object.fromEntries(tabs.map((tab) => [tab.value, tab.value === 'all' ? (allRows ?? []).length : (allRows ?? []).filter((item) => item.status === tab.value).length]));
  const safeQuery = query.replace(/[,%()\\]/g, ' ').replace(/\s+/g, ' ').trim();
  let filtered = allRows ?? [];
  if (status !== 'all') filtered = filtered.filter((item) => item.status === status);
  if (listingFilter) filtered = filtered.filter((item) => item.listing_id === listingFilter);
  if (safeQuery) {
    const needle = safeQuery.toLocaleLowerCase();
    filtered = filtered.filter((item) => item.visitor_name.toLocaleLowerCase().includes(needle) || item.message.toLocaleLowerCase().includes(needle));
  }
  const selectedListing = selected ? listingById.get(selected.listing_id) ?? 'Listing unavailable' : '';
  const rawWhatsappPhone = selected?.visitor_phone?.replace(/\D/g, '') ?? '';
  const whatsappPhone = rawWhatsappPhone.startsWith('0') ? `234${rawWhatsappPhone.slice(1)}` : rawWhatsappPhone;
  const whatsappText = selected ? `Hello ${selected.visitor_name}, thank you for contacting us about ${selectedListing}. We have received your enquiry and would be happy to help. ` : '';
  const whatsappHref = whatsappPhone ? `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(whatsappText)}` : null;
  const buildHref = (next: { status?: string; id?: string; q?: string; listing?: string }) => {
    const values = { status, q: query, listing: listingFilter, ...next };
    const search = new URLSearchParams();
    if (values.status && values.status !== 'all') search.set('status', values.status);
    if (values.q) search.set('q', values.q);
    if (values.listing) search.set('listing', values.listing);
    if (values.id) search.set('id', values.id);
    const suffix = search.toString();
    return `/provider/enquiries${suffix ? `?${suffix}` : ''}`;
  };

  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-sm font-medium text-lagoon">Guest conversations</p><h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">Enquiries</h1><p className="mt-2 text-sm text-ink/65">Reply to guests and keep track of every property enquiry.</p></div>
      <div className="rounded-2xl border border-pine/10 bg-white px-4 py-3"><p className="text-xs text-ink/65">Unread messages</p><p className="mt-0.5 font-display text-2xl font-semibold text-pine">{(allRows ?? []).filter((item) => !item.read_at).length}</p></div>
    </div>

    <div className="rounded-3xl border border-pine/10 bg-white p-3 sm:p-4">
      <div className="flex gap-1 overflow-x-auto pb-3" aria-label="Enquiry status filters">
        {tabs.map((tab) => <Link key={tab.value} href={buildHref({ status: tab.value, id: '' })} aria-current={status === tab.value ? 'page' : undefined} className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${status === tab.value ? 'bg-pine text-white' : 'text-ink/65 hover:bg-mist hover:text-pine'}`}>
          {tab.label}<span className={`rounded-full px-1.5 py-0.5 text-[10px] ${status === tab.value ? 'bg-white/15 text-white' : 'bg-mist text-ink/65'}`}>{counts[tab.value]}</span>
        </Link>)}
      </div>
      <form method="get" className="grid gap-2 border-t border-pine/10 pt-3 sm:grid-cols-[minmax(0,1fr)_220px_auto]">
        {status !== 'all' && <input type="hidden" name="status" value={status} />}
        <label className="relative block"><span className="sr-only">Search by visitor name or message</span><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35" /><input name="q" defaultValue={query} placeholder="Search name or message" className="h-10 w-full rounded-xl border border-pine/15 bg-white pl-9 pr-3 text-sm outline-none focus:border-lagoon focus:ring-2 focus:ring-lagoon/15" /></label>
        <label><span className="sr-only">Filter by listing</span><select name="listing" defaultValue={listingFilter} className="h-10 w-full rounded-xl border border-pine/15 bg-white px-3 text-sm text-ink outline-none focus:border-lagoon"><option value="">All listings</option>{(listings ?? []).map((listing) => <option key={listing.id} value={listing.id}>{listing.title}</option>)}</select></label>
        <Button type="submit" variant="secondary" size="md">Apply filters</Button>
      </form>
    </div>

    <div className="grid gap-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(420px,1.05fr)]">
      <section className="min-w-0 space-y-3">
        <div className="flex items-center justify-between"><h2 className="font-display text-lg font-semibold text-ink">{filtered.length} {filtered.length === 1 ? 'message' : 'messages'}</h2><span className="text-xs text-ink/65">Most recent first</span></div>
        {filtered.length ? filtered.map((item) => <Link key={item.id} href={buildHref({ id: item.id })} aria-current={selectedId === item.id ? 'true' : undefined} className={`block rounded-2xl border p-4 transition-colors ${selectedId === item.id ? 'border-lagoon bg-mist/70' : 'border-pine/10 bg-white hover:border-pine/25'} ${!item.read_at ? 'font-semibold' : ''}`}>
          <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-2"><span className={`h-2 w-2 shrink-0 rounded-full ${!item.read_at ? 'bg-lagoon' : 'bg-transparent'}`} /><span className="truncate text-sm text-ink">{item.visitor_name}</span></div><time className="shrink-0 text-[11px] font-normal text-ink/65">{dateTime(item.created_at)}</time></div>
          <p className={`mt-2 line-clamp-2 text-sm leading-5 ${!item.read_at ? 'text-ink/80' : 'font-normal text-ink/65'}`}>{item.message}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-normal text-ink/65"><span className="max-w-[65%] truncate">{listingById.get(item.listing_id) ?? 'Listing unavailable'}</span><span>·</span><span className="capitalize">{item.status}</span></div>
        </Link>) : <div className="rounded-2xl border border-dashed border-pine/20 bg-white px-5 py-10 text-center"><MessageSquareText className="mx-auto h-8 w-8 text-lagoon/70" /><h3 className="mt-3 font-display text-lg font-semibold text-ink">No matching enquiries</h3><p className="mt-1 text-sm text-ink/65">Try another status, search term or listing.</p></div>}
      </section>

      <section className="min-w-0">
        {selected ? <article className="sticky top-24 space-y-5 rounded-3xl border border-pine/10 bg-white p-5 sm:p-6">
          <EnquiryReadMarker enquiryId={selected.id} unread={!selected.read_at} />
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-medium uppercase tracking-[0.14em] text-lagoon">Enquiry details</p><h2 className="mt-1 font-display text-2xl font-semibold text-ink">{selected.visitor_name}</h2><p className="mt-1 text-xs text-ink/65">Received {dateTime(selected.created_at)}</p></div><span className="rounded-full bg-mist px-3 py-1 text-xs font-semibold capitalize text-pine">{selected.status}</span></div>
          <div className="grid gap-2 sm:grid-cols-2">
            {selected.visitor_phone && <a href={`tel:${selected.visitor_phone}`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-pine/15 px-3 text-sm font-semibold text-pine hover:bg-mist"><Phone className="h-4 w-4" />Call guest</a>}
            {whatsappHref && <a href={whatsappHref} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#E9F7EF] px-3 text-sm font-semibold text-[#176B42] hover:bg-[#DDF1E5]">WhatsApp guest <ArrowUpRight className="h-4 w-4" /></a>}
            {selected.visitor_email && <a href={`mailto:${selected.visitor_email}?subject=${encodeURIComponent(`Your enquiry about ${selectedListing}`)}`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-pine/15 px-3 text-sm font-semibold text-pine hover:bg-mist"><Mail className="h-4 w-4" />Email guest</a>}
          </div>
          <div className="rounded-2xl bg-mist/65 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-ink/65">Message</p><p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink/80">{selected.message}</p></div>
          <dl className="grid gap-x-4 gap-y-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-ink/65">Listing</dt><dd className="mt-1 font-semibold text-ink">{selectedListing}</dd></div>
            <div><dt className="text-xs text-ink/65">Guests</dt><dd className="mt-1 font-semibold text-ink">{selected.guests ?? 'Not specified'}</dd></div>
            <div><dt className="text-xs text-ink/65">Check-in</dt><dd className="mt-1 font-semibold text-ink">{selected.check_in ? dateOnly(selected.check_in) : 'Not specified'}</dd></div>
            <div><dt className="text-xs text-ink/65">Check-out</dt><dd className="mt-1 font-semibold text-ink">{selected.check_out ? dateOnly(selected.check_out) : 'Not specified'}</dd></div>
            <div><dt className="text-xs text-ink/65">Phone</dt><dd className="mt-1 font-semibold text-ink">{selected.visitor_phone ?? 'Not provided'}</dd></div>
            <div><dt className="text-xs text-ink/65">Email</dt><dd className="mt-1 break-all font-semibold text-ink">{selected.visitor_email ?? 'Not provided'}</dd></div>
          </dl>
          <div className="flex flex-wrap gap-2 border-t border-pine/10 pt-4">
            {selected.status !== 'contacted' && <form action={updateEnquiryStatus}><input type="hidden" name="enquiry_id" value={selected.id} /><input type="hidden" name="status" value="contacted" /><Button type="submit" size="sm">Mark contacted</Button></form>}
            {selected.status !== 'closed' && <form action={updateEnquiryStatus}><input type="hidden" name="enquiry_id" value={selected.id} /><input type="hidden" name="status" value="closed" /><Button type="submit" size="sm" variant="secondary">Close enquiry</Button></form>}
            {selected.status !== 'spam' && <form action={updateEnquiryStatus}><input type="hidden" name="enquiry_id" value={selected.id} /><input type="hidden" name="status" value="spam" /><Button type="submit" size="sm" variant="ghost" className="text-red-600 hover:bg-red-50">Mark spam</Button></form>}
          </div>
          <EnquiryReplyAssist enquiry={{ guest:selected.visitor_name, message:selected.message, checkIn:selected.check_in, checkOut:selected.check_out, guests:selected.guests }} listing={selectedListing}/>
        </article> : !(allRows ?? []).length ? <div className="rounded-3xl border border-dashed border-pine/20 bg-white px-6 py-14 text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-mist text-pine"><MessageSquareText className="h-6 w-6" /></div><h2 className="mt-4 font-display text-xl font-semibold text-ink">Your guest inbox is ready</h2><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-ink/65">When visitors send an enquiry from one of your live accommodation listings, their contact details and message arrive here. Keep your property information and photos up to date to help more guests find you.</p><Button asChild variant="secondary" className="mt-5"><Link href="/provider/listings"><Users className="h-4 w-4" />Improve your listing</Link></Button></div> : <div className="rounded-3xl border border-dashed border-pine/20 bg-white px-6 py-14 text-center"><MessageSquareText className="mx-auto h-8 w-8 text-lagoon/70" /><h2 className="mt-3 font-display text-lg font-semibold text-ink">Select an enquiry</h2><p className="mt-1 text-sm text-ink/65">Choose a message from the inbox to view its details and reply to the guest.</p></div>}
      </section>
    </div>
  </div>;
}
