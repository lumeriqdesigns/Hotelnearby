'use client';

import Image from 'next/image';

import { useMemo, useRef, useState, useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronDown, GripVertical, ImagePlus, LoaderCircle, MapPin, Plus, Save, Trash2, UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { AIAssist } from '@/components/ai/AIAssist';
import { AIAssistSlot } from './ai-assist-slot';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatNaira } from '@/lib/money';
import { FIXED_AMENITIES, listingSaveSchema } from '@/lib/listings/schemas';
import { addListingImage, deleteListingImage, reorderListingImages, saveListing, submitListingForReview, updateListingImage } from '@/app/provider/listings-actions';

type LocationOption = { id: string; name: string; state: string };
type ImageRow = { id: string; url: string; storage_path: string; alt: string | null; position: number };
type ListingValue = {
  id: string; title: string; slug: string; type: 'hotel' | 'guesthouse' | 'lodge' | 'resort' | 'apartment';
  location_id: string; address: string | null; latitude: number | null; longitude: number | null;
  description: string | null; house_rules: string | null; room_types: string | null; amenities: string[]; price_from_kobo: number | null; price_to_kobo: number | null;
  status: 'draft' | 'pending' | 'approved' | 'rejected'; rejection_reason: string | null; is_paused: boolean; cover_image_url: string | null;
};
type Tab = 'basics' | 'details' | 'pricing' | 'photos' | 'review';

const tabs: { id: Tab; label: string }[] = [
  { id: 'basics', label: 'Basics' }, { id: 'details', label: 'Details' }, { id: 'pricing', label: 'Pricing' }, { id: 'photos', label: 'Photos' }, { id: 'review', label: 'Review and submit' },
];

export function ListingEditor({ userId, locations, initialListing, initialImages, photoLimit }: {
  userId: string; locations: LocationOption[]; initialListing: ListingValue | null; initialImages: ImageRow[]; photoLimit: number | null;
}) {
  const router = useRouter();
  const [listingId, setListingId] = useState(initialListing?.id ?? null);
  const [title, setTitle] = useState(initialListing?.title ?? '');
  const [type, setType] = useState<ListingValue['type']>(initialListing?.type ?? 'hotel');
  const [locationId, setLocationId] = useState(initialListing?.location_id ?? '');
  const [address, setAddress] = useState(initialListing?.address ?? '');
  const [latitude, setLatitude] = useState(initialListing?.latitude?.toString() ?? '');
  const [longitude, setLongitude] = useState(initialListing?.longitude?.toString() ?? '');
  const [description, setDescription] = useState(initialListing?.description ?? '');
  const [houseRules, setHouseRules] = useState(initialListing?.house_rules ?? '');
  const [roomTypes, setRoomTypes] = useState(initialListing?.room_types ?? '');
  const [amenities, setAmenities] = useState<string[]>(initialListing?.amenities ?? []);
  const [customAmenity, setCustomAmenity] = useState('');
  const [priceFrom, setPriceFrom] = useState(initialListing?.price_from_kobo == null ? '' : String(initialListing.price_from_kobo / 100));
  const [priceTo, setPriceTo] = useState(initialListing?.price_to_kobo == null ? '' : String(initialListing.price_to_kobo / 100));
  const [images, setImages] = useState(initialImages);
  const [coverUrl, setCoverUrl] = useState(initialListing?.cover_image_url ?? initialImages[0]?.url ?? null);
  const [activeTab, setActiveTab] = useState<Tab>('basics');
  const [saved, setSaved] = useState<'saved' | 'unsaved'>(initialListing ? 'saved' : 'unsaved');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const status = initialListing?.status ?? 'draft';
  const approved = status === 'approved';
  const pendingReview = status === 'pending';

  const formValue = () => ({
    ...(listingId ? { id: listingId } : {}), title, type, locationId, address,
    latitude: latitude.trim() ? Number(latitude) : null,
    longitude: longitude.trim() ? Number(longitude) : null,
    description, houseRules, roomTypes, amenities,
    priceFrom: priceFrom.trim() ? Number(priceFrom) : '',
    priceTo: priceTo.trim() ? Number(priceTo) : '',
  });

  const save = (quiet = false) => {
    setError(''); setFieldErrors({});
    const parsed = listingSaveSchema.safeParse(formValue());
    if (!parsed.success) {
      setFieldErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0] ?? 'form'), issue.message])));
      setError('Please correct the highlighted listing details before saving.');
      setSaved('unsaved');
      return;
    }
    startTransition(async () => {
      const result = await saveListing(parsed.data);
      if (!result.ok) { setError(result.error); setFieldErrors(result.fieldErrors ?? {}); setSaved('unsaved'); return; }
      setListingId(result.data.id); setSaved('saved');
      const nextPath = `/provider/listings/${result.data.id}`;
      if (!listingId && quiet) window.history.replaceState(null, '', nextPath);
      if (!quiet) { router.replace(nextPath); router.refresh(); }
    });
  };

  const changeTab = (next: string) => {
    const nextTab = next as Tab;
    if (nextTab === activeTab) return;
    if (saved === 'unsaved' || !listingId) save(true);
    setActiveTab(nextTab);
  };

  const addAmenity = () => {
    const value = customAmenity.trim();
    if (!value || amenities.includes(value) || amenities.length >= 19) return;
    if (amenities.filter((item) => !(FIXED_AMENITIES as readonly string[]).includes(item)).length >= 5) {
      setError('You can add up to 5 custom amenities.'); return;
    }
    setAmenities((current) => [...current, value]); setCustomAmenity(''); setSaved('unsaved');
  };
  const toggleAmenity = (value: string) => {
    setAmenities((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]); setSaved('unsaved');
  };

  async function optimizeImage(file: File): Promise<Blob> {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Your browser could not process this photo.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    let quality = 0.8;
    let blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Could not convert this photo to WebP.')), 'image/webp', quality));
    while (blob.size > 300 * 1024 && quality > 0.42) {
      quality -= 0.08;
      blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Could not compress this photo.')), 'image/webp', quality));
    }
    while (blob.size > 300 * 1024 && Math.max(canvas.width, canvas.height) > 800) {
      const nextWidth = Math.max(1, Math.round(canvas.width * 0.88));
      const nextHeight = Math.max(1, Math.round(canvas.height * 0.88));
      canvas.width = nextWidth; canvas.height = nextHeight;
      const resizedContext = canvas.getContext('2d');
      if (!resizedContext) break;
      const compressedBitmap = await createImageBitmap(blob);
      resizedContext.drawImage(compressedBitmap, 0, 0, nextWidth, nextHeight);
      compressedBitmap.close();
      blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Could not compress this photo.')), 'image/webp', 0.72));
    }
    return blob;
  }

  const uploadFiles = async (files: FileList | File[]) => {
    if (!listingId) { setError('Save the Basics tab first to create this listing before uploading photos.'); return; }
    const selected = Array.from(files).filter((file) => file.type.startsWith('image/'));
    if (!selected.length) return;
    if (photoLimit == null) { setError('An active trial or subscription is required to upload photos. View your plan and billing options.'); return; }
    if (images.length + selected.length > photoLimit) {
      setError(`Your plan allows up to ${photoLimit} photos per listing. Remove a photo or upgrade your plan.`); return;
    }
    setUploading(true); setError('');
    let nextPosition = images.length;
    for (const file of selected) {
      try {
        const blob = await optimizeImage(file);
        const uuid = crypto.randomUUID();
        const path = `${userId}/${listingId}/${uuid}.webp`;
        const formData = new FormData();
        formData.set('listingId', listingId); formData.set('storagePath', path);
        formData.set('alt', title ? `${title} accommodation photo` : ''); formData.set('position', String(nextPosition));
        formData.set('file', new File([blob], `${uuid}.webp`, { type: 'image/webp' }));
        const result = await addListingImage(formData);
        if (!result.ok) { setError(result.error); continue; }
        setImages((current) => [...current, { id: result.data.id, url: result.data.url, storage_path: path, alt: title ? `${title} accommodation photo` : null, position: nextPosition }]);
        nextPosition += 1;
        setCoverUrl((current) => current ?? result.data.url);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'We could not process this photo.');
      }
    }
    setUploading(false); router.refresh();
  };

  const saveImageAlt = (image: ImageRow, alt: string, isCover: boolean) => startTransition(async () => {
    const result = await updateListingImage({ listingId: listingId!, imageId: image.id, alt, isCover });
    if (!result.ok) setError(result.error);
    else { setImages((current) => current.map((item) => item.id === image.id ? { ...item, alt } : item)); if (isCover) setCoverUrl(image.url); }
  });

  const removeImage = (image: ImageRow) => startTransition(async () => {
    const result = await deleteListingImage(listingId!, image.id);
    if (!result.ok) { setError(result.error); return; }
    setImages((current) => { const remaining = current.filter((item) => item.id !== image.id).map((item, index) => ({ ...item, position: index })); setCoverUrl((cover) => cover === image.url ? (remaining[0]?.url ?? null) : cover); return remaining; });
  });

  const reorder = (from: number, to: number) => {
    if (from === to || to < 0 || to >= images.length) return;
    const next = [...images]; const [item] = next.splice(from, 1); next.splice(to, 0, item);
    setImages(next.map((image, index) => ({ ...image, position: index })));
    setCoverUrl(next[0]?.url ?? null);
    startTransition(async () => {
      const result = await reorderListingImages(listingId!, next.map((image) => image.id));
      if (!result.ok) { setError(result.error); setImages(images); setCoverUrl(images[0]?.url ?? null); }
    });
  };

  const checklist = useMemo(() => [
    { label: 'A title', done: title.trim().length >= 3 },
    { label: 'A town', done: Boolean(locationId) },
    { label: 'A description of at least 80 characters', done: description.trim().length >= 80 },
    { label: 'At least 3 photos', done: images.length >= 3 },
    { label: 'A nightly price', done: priceFrom.trim() !== '' },
  ], [title, locationId, description, images.length, priceFrom]);
  const canSubmit = checklist.every((item) => item.done);
  const selectedTown = locations.find((location) => location.id === locationId);

  const submit = () => {
    setError('');
    const parsed = listingSaveSchema.safeParse(formValue());
    if (!parsed.success) {
      setFieldErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0] ?? 'form'), issue.message])));
      setError('Please correct the listing details before submitting.');
      setSaved('unsaved');
      return;
    }
    startTransition(async () => {
      let targetId = listingId;
      if (!targetId) {
        const savedListing = await saveListing(parsed.data);
        if (!savedListing.ok) { setError(savedListing.error); setFieldErrors(savedListing.fieldErrors ?? {}); setSaved('unsaved'); return; }
        targetId = savedListing.data.id;
        setListingId(targetId);
        setSaved('saved');
        window.history.replaceState(null, '', `/provider/listings/${targetId}`);
      }
      const result = await submitListingForReview(targetId);
      if (!result.ok) setError(result.error);
      else { setError(''); router.refresh(); }
    });
  };

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3"><Button asChild variant="ghost" size="sm"><Link href="/provider/listings"><ArrowLeft className="h-4 w-4" /> Listings</Link></Button><div><h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">{initialListing ? 'Edit listing' : 'Add a listing'}</h1><p className="mt-1 text-sm text-ink/65">Build a clear, helpful profile guests can trust.</p></div></div>
      <div className="flex flex-wrap items-center gap-3">{listingId && <Button asChild type="button" variant="secondary" size="sm"><Link href={`/provider/listings/${listingId}/preview`}>Preview</Link></Button>}<span className="text-xs text-ink/65" aria-live="polite">{isPending ? <span className="inline-flex items-center gap-1 text-ink/65"><LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Saving</span> : saved === 'saved' ? <span className="inline-flex items-center gap-1 text-lagoon"><CheckCircle2 className="h-3.5 w-3.5" /> Saved</span> : 'Unsaved changes'}</span><Button onClick={() => save(false)} loading={isPending}><Save className="h-4 w-4" /> Save</Button></div>
    </div>

    {pendingReview && <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0" /><div><p className="font-semibold">In review</p><p className="mt-1 text-sm">You can continue editing. Your listing will remain in the review queue.</p></div></div>}
    {initialListing?.status === 'rejected' && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-950"><p className="font-semibold">Changes requested</p><p className="mt-1 text-sm">{initialListing.rejection_reason || 'Please review your listing details and submit again.'}</p><p className="mt-2 text-xs font-semibold">Fix the details and resubmit when ready.</p></div>}
    {approved && <div className="rounded-2xl border border-lagoon/20 bg-mist p-4 text-pine"><p className="font-semibold">This listing is live</p><p className="mt-1 text-sm">Your public URL is locked after approval. You can still update the listing details.</p></div>}
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

    <Tabs value={activeTab} onValueChange={changeTab} className="space-y-5">
      <TabsList className="grid h-auto w-full grid-cols-5 gap-1 rounded-xl bg-white p-1 ring-1 ring-pine/10">
        {tabs.map((tab, index) => <TabsTrigger key={tab.id} value={tab.id} className="min-w-0 rounded-lg px-1 py-2 text-[11px] data-[state=active]:bg-mist data-[state=active]:text-pine sm:px-3 sm:text-sm"><span className="mr-1 hidden sm:inline">{index + 1}.</span>{tab.label}</TabsTrigger>)}
      </TabsList>

      <TabsContent value="basics" className="mt-0"><section className="space-y-5 rounded-2xl border border-pine/10 bg-white p-4 sm:p-6"><div><h2 className="font-display text-xl font-semibold text-ink">The essentials</h2><p className="mt-1 text-sm text-ink/65">Start with the details guests use to identify your property.</p></div>
        <Field label="Listing title" error={fieldErrors.title}><Input aria-label="Listing title" aria-invalid={!!fieldErrors.title} aria-describedby={fieldErrors.title ? "listing-title-error" : undefined} value={title} maxLength={120} placeholder="e.g. Riverside Suites Ilorin" onChange={(event) => { setTitle(event.target.value); setSaved('unsaved'); }} /><p className="mt-1 text-right text-xs text-ink/65">{title.length}/120</p><AIAssist feature="provider_title_amenities" label="Suggest title and amenities" content={JSON.stringify({ title, town: locations.find((item) => item.id === locationId)?.name ?? '', type, description, currentAmenities: amenities, fixedAmenities: FIXED_AMENITIES })} onAccept={(text) => { try { const value = JSON.parse(text) as { title?: string; amenities?: string[] }; if (value.title) setTitle(value.title.slice(0, 120)); if (Array.isArray(value.amenities)) setAmenities(value.amenities.filter((item) => (FIXED_AMENITIES as readonly string[]).includes(item))); setSaved('unsaved'); } catch { setError('The AI suggestion could not be read. Please regenerate it.'); } }} /></Field>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Property type"><select aria-label="Property type" value={type} onChange={(event) => { setType(event.target.value as ListingValue['type']); setSaved('unsaved'); }} className="h-10 w-full rounded-md border border-pine/15 bg-white px-3 text-sm"><option value="hotel">Hotel</option><option value="guesthouse">Guesthouse</option><option value="lodge">Lodge</option><option value="resort">Resort</option><option value="apartment">Apartment</option></select></Field><Field label="Town" error={fieldErrors.locationId}><select aria-label="Town" aria-invalid={!!fieldErrors.locationId} aria-describedby={fieldErrors.locationId ? "town-error" : undefined} value={locationId} onChange={(event) => { setLocationId(event.target.value); setSaved('unsaved'); }} className="h-10 w-full rounded-md border border-pine/15 bg-white px-3 text-sm"><option value="">Select a town</option>{locations.map((location) => <option key={location.id} value={location.id}>{location.name}, {location.state}</option>)}</select></Field></div>
        <Field label="Street address"><Input aria-label="Street address" value={address} maxLength={300} placeholder="Street, area and nearby landmark" onChange={(event) => { setAddress(event.target.value); setSaved('unsaved'); }} /></Field>
        <div><div className="flex flex-wrap items-center justify-between gap-2"><label className="text-sm font-semibold text-ink">Map pin <span className="font-normal text-ink/65">(optional)</span></label><Button type="button" size="sm" variant="secondary" onClick={() => { if (!navigator.geolocation) { setError('Location is not available in this browser.'); return; } navigator.geolocation.getCurrentPosition((position) => { setLatitude(position.coords.latitude.toFixed(6)); setLongitude(position.coords.longitude.toFixed(6)); setSaved('unsaved'); }, () => setError('We could not get your location. You can enter the coordinates instead.'), { enableHighAccuracy: true, timeout: 10000 }); }}><MapPin className="h-4 w-4" /> Use my current location</Button></div><div className="mt-2 grid gap-3 sm:grid-cols-2"><Input aria-label="Latitude" type="number" step="any" min="-90" max="90" placeholder="Latitude" value={latitude} onChange={(event) => { setLatitude(event.target.value); setSaved('unsaved'); }} /><Input aria-label="Longitude" type="number" step="any" min="-180" max="180" placeholder="Longitude" value={longitude} onChange={(event) => { setLongitude(event.target.value); setSaved('unsaved'); }} /></div><p className="mt-1 text-xs text-ink/65">You can leave both coordinates empty if you do not have a map pin.</p></div>
      </section></TabsContent>

      <TabsContent value="details" className="mt-0"><section className="space-y-5 rounded-2xl border border-pine/10 bg-white p-4 sm:p-6"><div><h2 className="font-display text-xl font-semibold text-ink">Describe the stay</h2><p className="mt-1 text-sm text-ink/65">Help guests understand what makes your property a good fit.</p></div><Field label="Description"><Textarea aria-label="Property description" value={description} maxLength={5000} rows={7} placeholder="Describe your rooms, atmosphere, location and what guests can expect..." onChange={(event) => { setDescription(event.target.value); setSaved('unsaved'); }} /><p className="mt-1 text-right text-xs text-ink/65">{description.length.toLocaleString()}/5,000 characters</p><AIAssistSlot field="description" value={description} onAccept={(value) => { setDescription(value.slice(0, 5000)); setSaved('unsaved'); }} context={{ title, town: locations.find((item) => item.id === locationId)?.name ?? '', type, amenities, priceFrom, priceTo, photoCount: images.length }} /></Field>
        <div className="grid gap-5 md:grid-cols-2"><div><label className="mb-2 block text-sm font-semibold text-ink">House rules</label><Textarea value={houseRules} maxLength={3000} rows={4} placeholder="Add your actual house rules. Leave blank if not set." onChange={(event)=>{setHouseRules(event.target.value);setSaved('unsaved');}}/><p className="mt-1 text-right text-xs text-ink/65">{houseRules.length}/3,000</p><AIAssist feature="provider_house_rules" label="Improve house rules" content={houseRules || 'No house rules provided. Do not invent rules; return a prompt asking the provider to supply them.'} onAccept={(value)=>{setHouseRules(value.slice(0,3000));setSaved('unsaved');}} disabled={!houseRules.trim()}/></div><div><label className="mb-2 block text-sm font-semibold text-ink">Room types</label><Textarea value={roomTypes} maxLength={3000} rows={4} placeholder="List room types and details you can confirm." onChange={(event)=>{setRoomTypes(event.target.value);setSaved('unsaved');}}/><p className="mt-1 text-right text-xs text-ink/65">{roomTypes.length}/3,000</p><AIAssist feature="provider_room_type" label="Improve room wording" content={roomTypes} onAccept={(value)=>{setRoomTypes(value.slice(0,3000));setSaved('unsaved');}} disabled={!roomTypes.trim()}/></div></div>
        <div><label className="text-sm font-semibold text-ink">Amenities</label><p className="mt-1 text-xs text-ink/65">Select everything available at this property.</p><div className="mt-3 flex flex-wrap gap-2">{FIXED_AMENITIES.map((item) => <button key={item} type="button" aria-pressed={amenities.includes(item)} onClick={() => toggleAmenity(item)} className={`rounded-full border px-3 py-2 text-xs font-medium transition-colors ${amenities.includes(item) ? 'border-pine bg-pine text-white' : 'border-pine/15 bg-white text-ink/70 hover:bg-mist'}`}>{amenities.includes(item) && <Check className="mr-1 inline h-3 w-3" />}{item}</button>)}</div></div>
        <div><label className="text-sm font-semibold text-ink">Add your own (up to 5)</label><div className="mt-2 flex gap-2"><Input value={customAmenity} maxLength={60} placeholder="e.g. Rooftop lounge" onChange={(event) => setCustomAmenity(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addAmenity(); } }} /><Button type="button" variant="secondary" onClick={addAmenity}><Plus className="h-4 w-4" /> Add</Button></div><div className="mt-2 flex flex-wrap gap-2">{amenities.filter((item) => !(FIXED_AMENITIES as readonly string[]).includes(item)).map((item) => <button key={item} type="button" onClick={() => toggleAmenity(item)} className="rounded-full bg-mist px-3 py-1.5 text-xs text-pine">{item} ×</button>)}</div></div>
      </section></TabsContent>

      <TabsContent value="pricing" className="mt-0"><section className="space-y-5 rounded-2xl border border-pine/10 bg-white p-4 sm:p-6"><div><h2 className="font-display text-xl font-semibold text-ink">Nightly pricing</h2><p className="mt-1 text-sm text-ink/65">Enter prices in Nigerian naira. Your public listing will show the range.</p></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Price from (₦)" error={fieldErrors.priceFrom}><Input aria-label="Price from in naira" aria-invalid={!!fieldErrors.priceFrom} aria-describedby={fieldErrors.priceFrom ? "price-from-error" : undefined} type="number" min="0" step="1" inputMode="numeric" placeholder="25000" value={priceFrom} onChange={(event) => { setPriceFrom(event.target.value); setSaved('unsaved'); }} /></Field><Field label="Price to (₦)" error={fieldErrors.priceTo}><Input aria-label="Price to in naira" aria-invalid={!!fieldErrors.priceTo} aria-describedby={fieldErrors.priceTo ? "price-to-error" : undefined} type="number" min="0" step="1" inputMode="numeric" placeholder="45000" value={priceTo} onChange={(event) => { setPriceTo(event.target.value); setSaved('unsaved'); }} /><p className="mt-1 text-xs text-ink/65">Optional. Must be equal to or higher than the starting price.</p></Field></div><div className="rounded-xl bg-mist p-4"><p className="text-xs font-semibold text-pine">Public price preview</p><p className="mt-1 font-display text-2xl font-semibold text-ink">{priceFrom ? formatNaira(Math.round(Number(priceFrom) * 100)) : 'Add a starting price'}{priceTo ? ` – ${formatNaira(Math.round(Number(priceTo) * 100))}` : ''}<span className="ml-1 text-sm font-normal text-ink/65">per night</span></p></div></section></TabsContent>

      <TabsContent value="photos" className="mt-0"><section className="space-y-5 rounded-2xl border border-pine/10 bg-white p-4 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-xl font-semibold text-ink">Property photos</h2><p className="mt-1 text-sm text-ink/65">Use bright, clear images. The first photo is your cover image.</p></div><Badge variant="info">{images.length} of {photoLimit ?? '—'} photos</Badge></div>
        <div onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); void uploadFiles(event.dataTransfer.files); }} className={`rounded-2xl border-2 border-dashed p-7 text-center transition-colors ${dragging ? 'border-lagoon bg-mist' : 'border-pine/20 bg-mist/40'}`}><UploadCloud className="mx-auto h-8 w-8 text-pine" /><p className="mt-3 font-semibold text-ink">Drop photos here</p><p className="mt-1 text-xs text-ink/65">Images are resized to a maximum of 1600px and converted to WebP.</p><Button type="button" variant="secondary" className="mt-4" disabled={uploading || !listingId || photoLimit == null || images.length >= photoLimit} onClick={() => fileRef.current?.click()}>{uploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Choose photos</Button><input ref={fileRef} type="file" accept="image/*" multiple className="sr-only" onChange={(event) => { if (event.target.files) void uploadFiles(event.target.files); event.target.value = ''; }} /><p className="mt-2 text-xs text-ink/65">Save Basics first to enable photo uploads.</p></div>
        {images.length > 0 && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{images.map((image, index) => <div key={image.id} draggable onDragStart={() => setDragIndex(index)} onDragOver={(event) => event.preventDefault()} onDrop={() => { if (dragIndex != null) reorder(dragIndex, index); setDragIndex(null); }} className="overflow-hidden rounded-xl border border-pine/10 bg-white"><div className="relative aspect-[16/10] bg-mist"><Image src={image.url} alt={image.alt || 'Listing photo'} fill sizes="(max-width:640px) 100vw, 33vw" className="object-cover" /><span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-1 text-[10px] font-semibold text-ink"><GripVertical className="h-3 w-3" /> Drag to reorder</span>{image.url === coverUrl && <span className="absolute bottom-2 left-2 rounded-full bg-saffron px-2 py-1 text-[10px] font-bold text-ink">Cover photo</span>}</div><div className="space-y-2 p-3"><Input aria-label="Photo alt text" maxLength={180} defaultValue={image.alt ?? ''} placeholder="Describe this photo" onBlur={(event) => { if (event.target.value !== (image.alt ?? '')) saveImageAlt(image, event.target.value, false); }} /><div className="flex items-center justify-between gap-2"><button type="button" onClick={() => saveImageAlt(image, image.alt ?? '', true)} className="text-xs font-semibold text-lagoon">{image.url === coverUrl ? 'Cover selected' : 'Make cover'}</button><ConfirmDialog trigger={<Button type="button" size="sm" variant="ghost" className="h-8 px-2 text-xs text-red-700"><Trash2 className="h-3.5 w-3.5" /> Delete</Button>} title="Delete this photo?" description="The image file and its listing photo record will be permanently removed." confirmLabel="Delete photo" destructive onConfirm={() => removeImage(image)} /></div><div className="flex items-center justify-end gap-2"><button type="button" aria-label={`Move photo ${index + 1} earlier`} disabled={index === 0 || isPending} onClick={() => reorder(index, index - 1)} className="text-xs text-ink/65 underline underline-offset-2 disabled:opacity-30">Move earlier</button><button type="button" aria-label={`Move photo ${index + 1} later`} disabled={index === images.length - 1 || isPending} onClick={() => reorder(index, index + 1)} className="text-xs text-ink/65 underline underline-offset-2 disabled:opacity-30">Move later</button></div></div></div>)}</div>}
      </section></TabsContent>

      <TabsContent value="review" className="mt-0"><div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(300px,0.8fr)]"><section className="rounded-2xl border border-pine/10 bg-white p-4 sm:p-6"><h2 className="font-display text-xl font-semibold text-ink">Ready for review?</h2><p className="mt-1 text-sm text-ink/65">Complete each item before sending your listing to our team.</p><ul className="mt-5 space-y-3">{checklist.map((item) => <li key={item.label} className="flex items-center gap-3 text-sm"><span className={`grid h-6 w-6 place-items-center rounded-full ${item.done ? 'bg-lagoon/10 text-lagoon' : 'bg-amber-50 text-amber-700'}`}>{item.done ? <Check className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}</span><span className={item.done ? 'text-ink/65' : 'font-medium text-ink'}>{item.label}</span></li>)}</ul><Button className="mt-6 w-full" disabled={!canSubmit || isPending || pendingReview || approved} loading={isPending} onClick={submit}>{initialListing?.status === 'rejected' ? 'Fix and resubmit' : 'Submit for review'} <ArrowRight className="h-4 w-4" /></Button>{!canSubmit && <p className="mt-2 text-center text-xs text-ink/65">Finish the checklist to enable submission.</p>}{pendingReview && <p className="mt-3 text-center text-sm font-medium text-amber-800">Your listing is in review. Changes are saved without removing it from the queue.</p>}</section>
        <section className="overflow-hidden rounded-2xl border border-pine/10 bg-white"><div className="border-b border-pine/10 px-4 py-3"><p className="text-sm font-semibold text-ink">Public card preview</p></div><div className="p-4"><div className="overflow-hidden rounded-xl border border-pine/10"><div className="relative aspect-[16/9] bg-mist">{coverUrl && <Image src={coverUrl} alt="Listing cover preview" fill sizes="(max-width:1280px) 100vw, 40vw" className="object-cover" />}</div> <div className="space-y-2 p-4"><Badge variant="neutral">{type}</Badge><h3 className="font-display text-lg font-semibold text-ink">{title || 'Your property title'}</h3><p className="text-xs text-ink/65">{selectedTown ? `${selectedTown.name}, ${selectedTown.state}` : 'Choose a town'}</p><p className="line-clamp-3 text-sm text-ink/65">{description || 'Your property description will appear here.'}</p><p className="font-semibold text-pine">{priceFrom ? formatNaira(Math.round(Number(priceFrom) * 100)) : 'Price not set'}{priceTo ? ` – ${formatNaira(Math.round(Number(priceTo) * 100))}` : ''}<span className="ml-1 text-xs font-normal text-ink/65">per night</span></p></div></div></div></section></div></TabsContent>
    </Tabs>

    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-ink/65">{approved ? 'Approved listings keep their original public URL.' : pendingReview ? 'Your listing stays in review while you make edits.' : 'Your changes are saved as a draft until you submit for review.'}</p><div className="flex gap-2"><Button variant="secondary" onClick={() => save(false)} loading={isPending}><Save className="h-4 w-4" /> Save changes</Button>{activeTab !== 'review' && <Button onClick={() => changeTab(tabs[Math.min(tabs.findIndex((tab) => tab.id === activeTab) + 1, tabs.length - 1)].id)}>Next <ChevronDown className="h-4 w-4 -rotate-90" /></Button>}</div></div>
  </div>;
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  const errorId = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-error`;
  return <div><label className="mb-2 block text-sm font-semibold text-ink">{label}</label>{children}{error && <p id={errorId} role="alert" className="mt-1 text-xs text-red-700">{error}</p>}</div>;
}
