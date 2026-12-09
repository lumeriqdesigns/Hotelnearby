'use client';

import Image from 'next/image';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ArrowRight, BedDouble, MapPin, MessageSquare, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Switch } from '@/components/ui/switch';
import { formatNaira } from '@/lib/money';
import { deleteListing, setListingPaused } from '@/app/provider/listings-actions';

type Row = {
  id: string; title: string; slug: string; status: 'draft' | 'pending' | 'approved' | 'rejected';
  is_paused: boolean; rejection_reason: string | null; cover_image_url: string | null;
  price_from_kobo: number | null; price_to_kobo: number | null; town: string; state: string; enquiryCount: number;
};

const statusMeta = {
  draft: { label: 'Draft', variant: 'neutral' as const },
  pending: { label: 'In review', variant: 'warning' as const },
  approved: { label: 'Live', variant: 'success' as const },
  rejected: { label: 'Rejected', variant: 'danger' as const },
};

export function ListingList({ listings, used, limit, photoLimit }: { listings: Row[]; used: number; limit: number | null; photoLimit: number | null }) {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();
  const atLimit = limit != null && used >= limit;
  const noPlanAccess = limit == null;
  const pause = (id: string, paused: boolean) => startTransition(async () => {
    const result = await setListingPaused(id, paused);
    setMessage(result.ok ? '' : result.error); router.refresh();
  });
  const remove = (id: string) => startTransition(async () => {
    const result = await deleteListing(id);
    setMessage(result.ok ? '' : result.error); router.refresh();
  });

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pine/10 bg-white p-4"><div><p className="text-sm font-semibold text-ink">{limit == null ? `${used} listings in your account` : `${used} of ${limit} listings used`}</p><p className="mt-1 text-xs text-ink/65">{photoLimit == null ? 'Photo allowance appears with an active plan.' : `Up to ${photoLimit} photos per listing on your plan.`}</p>{limit != null && <div className="mt-3 h-1.5 w-48 max-w-full overflow-hidden rounded-full bg-mist"><div className={`h-full rounded-full ${atLimit ? 'bg-amber-500' : 'bg-lagoon'}`} style={{ width: `${Math.min(100, (used / Math.max(1, limit)) * 100)}%` }} /></div>}</div>{atLimit || noPlanAccess ? <Button disabled><Plus className="h-4 w-4" /> Add a listing</Button> : <Button asChild><Link href="/provider/listings/new"><Plus className="h-4 w-4" /> Add a listing</Link></Button>}</div>
    {atLimit && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="font-semibold text-amber-950">You’ve reached your listing limit</p><p className="mt-1 text-sm text-amber-900/80">Upgrade your plan to add another property and make room for more guests.</p><Button asChild variant="secondary" className="mt-3"><Link href="/provider/billing">Explore plans <ArrowRight className="h-4 w-4" /></Link></Button></div>}
    {noPlanAccess && <div className="rounded-2xl border border-pine/10 bg-mist/70 p-4"><p className="font-semibold text-pine">An active trial or subscription is needed</p><p className="mt-1 text-sm text-ink/65">Choose a plan or start your free trial before creating listings and uploading photos.</p><Button asChild variant="secondary" className="mt-3"><Link href="/provider/billing">View plans <ArrowRight className="h-4 w-4" /></Link></Button></div>}
    {message && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{message}</p>}
    {listings.length === 0 ? <EmptyState icon={BedDouble} title="Add your first listing" message="Create a property profile with its location, facilities, nightly price and photos. You can save it as a draft and submit it when it is ready." action={noPlanAccess ? 'View plans' : 'Add your first listing'} onAction={() => router.push(noPlanAccess ? '/provider/billing' : '/provider/listings/new')} /> : <div className="grid gap-4 xl:grid-cols-2">{listings.map((listing) => {
      const status = statusMeta[listing.status];
      return <article key={listing.id} className="overflow-hidden rounded-2xl border border-pine/10 bg-white shadow-sm">
        <div className="flex gap-4 p-4 sm:p-5"><div className="h-24 w-28 shrink-0 overflow-hidden rounded-xl bg-mist sm:h-28 sm:w-36">{listing.cover_image_url ? <Image src={listing.cover_image_url} alt="" width={288} height={224} sizes="144px" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-pine/50"><BedDouble className="h-7 w-7" /></div>}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><Badge variant={listing.is_paused ? 'neutral' : status.variant}>{status.label}</Badge>{listing.is_paused && <Badge variant="neutral">Paused</Badge>}</div><h2 className="mt-2 truncate font-display text-lg font-semibold text-ink">{listing.title}</h2><p className="mt-1 flex items-center gap-1 text-xs text-ink/65"><MapPin className="h-3.5 w-3.5" />{listing.town}, {listing.state}</p><p className="mt-2 text-sm font-semibold text-pine">{listing.price_from_kobo == null ? 'Price not set' : formatNaira(listing.price_from_kobo)}{listing.price_to_kobo != null ? ` – ${formatNaira(listing.price_to_kobo)}` : ''}<span className="ml-1 text-xs font-normal text-ink/65">per night</span></p></div></div>
        {listing.status === 'rejected' && <div className="mx-4 mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900 sm:mx-5"><p className="font-semibold">Admin feedback</p><p className="mt-1">{listing.rejection_reason || 'Please review your listing details and resubmit it for approval.'}</p></div>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-pine/10 px-4 py-3 sm:px-5"><span className="inline-flex items-center gap-1.5 text-xs text-ink/65"><MessageSquare className="h-3.5 w-3.5" />{listing.enquiryCount} enquiries</span><div className="flex flex-wrap items-center gap-2"><Button asChild size="sm" variant="secondary"><Link href={`/provider/listings/${listing.id}`}><Pencil className="h-3.5 w-3.5" /> Edit</Link></Button><label className="inline-flex items-center gap-2 text-xs font-medium text-ink/65"><Switch checked={listing.is_paused} onCheckedChange={(checked) => pause(listing.id, checked)} disabled={pending} aria-label={listing.is_paused ? 'Unpause listing' : 'Pause listing'} />{listing.is_paused ? 'Paused' : 'Pause'}</label><ConfirmDialog trigger={<Button size="sm" variant="ghost" className="text-red-700 hover:bg-red-50 hover:text-red-800"><Trash2 className="h-3.5 w-3.5" /> Delete</Button>} title="Delete this listing?" description="This permanently deletes the listing, its photos and related listing data. This action cannot be undone." confirmLabel="Delete listing" destructive onConfirm={() => remove(listing.id)} /></div></div>
      </article>;
    })}</div>}
  </div>;
}
