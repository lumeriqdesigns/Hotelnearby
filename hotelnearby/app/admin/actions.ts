'use server';

import { revalidatePublicContent } from '@/lib/public/revalidate';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/auth';
import { nairaToKobo } from '@/lib/money';
import { slugify } from '@/lib/slug';
import { queueEmail } from '@/lib/email/queue';
import { publicEnv } from '@/lib/env';

const uuid = z.string().uuid();
const text = (v: FormDataEntryValue | null) => String(v ?? '').trim();
const number = (v: FormDataEntryValue | null, fallback = 0) => { const raw = text(v); if (!raw) return fallback; const n = Number(raw); return Number.isFinite(n) ? n : Number.NaN; };
const checked = (v: FormDataEntryValue | null) => v === 'on' || v === 'true' || v === '1';
const refresh = (...paths: string[]) => paths.forEach((path) => revalidatePath(path));

export async function setProviderFlags(formData: FormData) {
  const { supabase } = await requireAdmin();
  const parsed = z.object({ id: uuid, verified: z.boolean(), suspended: z.boolean() }).parse({
    id: text(formData.get('provider_id')), verified: checked(formData.get('is_verified')), suspended: checked(formData.get('suspended')),
  });
  const { id, verified, suspended } = parsed;
  const [{ error: providerError }, { error: profileError }] = await Promise.all([
    supabase.from('providers').update({ is_verified: verified }).eq('id', id),
    supabase.from('profiles').update({ status: suspended ? 'suspended' : 'active' }).eq('id', id),
  ]);
  if (providerError || profileError) throw new Error('Could not update provider account.');
  refresh('/admin/providers', `/admin/providers/${id}`);
}

export async function updateListing(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = uuid.parse(text(formData.get('listing_id')));
  const rawApprovedAt = text(formData.get('approved_at'));
  const parsedApprovedAt = rawApprovedAt ? new Date(rawApprovedAt) : null;
  if (parsedApprovedAt && !Number.isFinite(parsedApprovedAt.getTime())) throw new Error('Enter a valid approval date.');
  const { data: before, error: beforeError } = await supabase.from('listings').select('status,title,provider_id').eq('id', id).single();
  if (beforeError || !before) throw new Error('Listing not found.');
  const payload = z.object({
    provider_id: z.string().uuid(), location_id: z.string().uuid(), title: z.string().min(3).max(120),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), type: z.enum(['hotel', 'guesthouse', 'lodge', 'resort', 'apartment']),
    description: z.string().max(5000), house_rules: z.string().max(3000), room_types: z.string().max(3000), address: z.string().max(500).nullable(),
    price_from_kobo: z.number().int().nonnegative().nullable(), price_to_kobo: z.number().int().nonnegative().nullable(),
    amenities: z.array(z.string().max(80)).max(50), latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(), cover_image_url: z.string().url().nullable(),
    status: z.enum(['draft','pending','approved','rejected']), rejection_reason: z.string().max(1000).nullable(),
    is_paused: z.boolean(), is_featured: z.boolean(), rank: z.number().int().min(-32768).max(32767), approved_at: z.string().datetime().nullable(),
  }).parse({
    provider_id: text(formData.get('provider_id')), location_id: text(formData.get('location_id')),
    title: text(formData.get('title')), slug: text(formData.get('slug')), type: text(formData.get('type')),
    description: text(formData.get('description')), house_rules: text(formData.get('house_rules')), room_types: text(formData.get('room_types')), address: text(formData.get('address')) || null,
    price_from_kobo: text(formData.get('price_from_naira')) ? nairaToKobo(number(formData.get('price_from_naira'))) : null,
    price_to_kobo: text(formData.get('price_to_naira')) ? nairaToKobo(number(formData.get('price_to_naira'))) : null,
    amenities: text(formData.get('amenities')).split('\n').map((s) => s.trim()).filter(Boolean),
    latitude: text(formData.get('latitude')) ? number(formData.get('latitude')) : null,
    longitude: text(formData.get('longitude')) ? number(formData.get('longitude')) : null,
    cover_image_url: text(formData.get('cover_image_url')) || null,
    status: text(formData.get('status')), rejection_reason: text(formData.get('rejection_reason')) || null,
    is_paused: checked(formData.get('is_paused')), is_featured: checked(formData.get('is_featured')),
    rank: number(formData.get('rank')), approved_at: parsedApprovedAt ? parsedApprovedAt.toISOString() : null,
  });
  if (payload.status === 'rejected' && !payload.rejection_reason) throw new Error('A rejection reason is required when status is rejected.');
  if (payload.status === 'approved') { if (before.status !== 'approved' && !payload.approved_at) payload.approved_at = new Date().toISOString(); payload.rejection_reason = null; }
  const { error } = await supabase.from('listings').update(payload).eq('id', id);
  if (error) throw new Error('Could not save listing changes. Check the slug, provider and price range.');
  revalidatePublicContent('listings');
  if (before.status !== payload.status && (payload.status === 'approved' || payload.status === 'rejected')) {
    const { data: recipient } = await supabase.from('profiles').select('email').eq('id', payload.provider_id).maybeSingle();
    if (recipient?.email) await queueEmail(recipient.email, payload.status === 'approved' ? 'listing_approved' : 'listing_rejected', { listing_title: payload.title, reason: payload.rejection_reason });
  }
  refresh('/admin/listings', `/admin/listings/${id}`);
}

export async function reviewListing(formData: FormData) {
  const { supabase } = await requireAdmin();
  const review = z.object({ id: uuid, decision: z.enum(['approved', 'rejected']), reason: z.string().max(1000) })
    .superRefine((value, ctx) => { if (value.decision === 'rejected' && value.reason.trim().length < 8) ctx.addIssue({ code: 'custom', path: ['reason'], message: 'A clear rejection reason is required.' }); })
    .parse({ id: text(formData.get('listing_id')), decision: text(formData.get('decision')), reason: text(formData.get('reason')) });
  const { id, decision, reason } = review;
  const { data: listing, error: listingError } = await supabase.from('listings').select('id,title,provider_id,status').eq('id', id).single();
  if (listingError || !listing) throw new Error('Listing not found.');
  const { data: profile } = await supabase.from('profiles').select('email').eq('id', listing.provider_id).single();
  const { error } = await supabase.from('listings').update({ status: decision, rejection_reason: decision === 'rejected' ? reason : null, approved_at: decision === 'approved' ? new Date().toISOString() : null }).eq('id', id);
  if (error) throw new Error('Could not update listing review status.');
  revalidatePublicContent('listings');
  if (profile?.email && listing.status !== decision) await queueEmail(profile.email, decision === 'approved' ? 'listing_approved' : 'listing_rejected', { listing_title: listing.title, reason });
  refresh('/admin', '/admin/listings', `/admin/listings/${id}`);
}

export async function markEnquirySpam(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = z.string().uuid().parse(text(formData.get('enquiry_id')));
  const { error } = await supabase.from('enquiries').update({ status: 'spam' }).eq('id', id);
  if (error) throw new Error('Could not mark enquiry as spam.');
  refresh('/admin/enquiries', '/admin');
}

export async function markMessageHandled(formData: FormData) {
  const { supabase } = await requireAdmin();
  const parsed = z.object({ id: uuid, handled: z.boolean() }).parse({ id: text(formData.get('message_id')), handled: checked(formData.get('handled')) });
  const { id, handled } = parsed;
  const { error } = await supabase.from('contact_messages').update({ is_handled: handled }).eq('id', id);
  if (error) throw new Error('Could not update contact message.');
  refresh('/admin/messages', '/admin');
}

export async function savePlan(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = text(formData.get('plan_id'));
  const parsed = z.object({
    name: z.string().min(2).max(80), slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), tagline: z.string().max(180), regular: z.number().nonnegative(), early: z.number().nonnegative(),
    listing_limit: z.number().int().min(1).max(1000), photo_limit: z.number().int().min(1).max(500), ai_monthly_quota: z.number().int().min(0).max(100000),
    priority_rank: z.number().int().min(0).max(1000), sort_order: z.number().int().min(0).max(1000), features: z.array(z.string().min(1).max(180)).max(40),
    paystack_plan_code: z.string().max(160), paystack_early_bird_plan_code: z.string().max(160), featured_slots: z.boolean(), has_analytics: z.boolean(), is_active: z.boolean(),
  }).parse({
    name: text(formData.get('name')), slug: text(formData.get('slug')) || slugify(text(formData.get('name'))), tagline: text(formData.get('tagline')), regular: number(formData.get('regular_naira')), early: number(formData.get('early_naira')),
    listing_limit: number(formData.get('listing_limit')), photo_limit: number(formData.get('photo_limit')), ai_monthly_quota: number(formData.get('ai_monthly_quota')),
    priority_rank: number(formData.get('priority_rank')), sort_order: number(formData.get('sort_order')), features: text(formData.get('features')).split('\n').map((x) => x.trim()).filter(Boolean),
    paystack_plan_code: text(formData.get('paystack_plan_code')), paystack_early_bird_plan_code: text(formData.get('paystack_early_bird_plan_code')),
    featured_slots: checked(formData.get('featured_slots')), has_analytics: checked(formData.get('has_analytics')), is_active: checked(formData.get('is_active')),
  });
  const values = { slug: parsed.slug, name: parsed.name, tagline: parsed.tagline || null, regular_price_kobo: nairaToKobo(parsed.regular), early_bird_price_kobo: nairaToKobo(parsed.early), listing_limit: parsed.listing_limit, photo_limit: parsed.photo_limit, ai_monthly_quota: parsed.ai_monthly_quota, priority_rank: parsed.priority_rank, sort_order: parsed.sort_order, features: parsed.features, paystack_plan_code: parsed.paystack_plan_code || null, paystack_early_bird_plan_code: parsed.paystack_early_bird_plan_code || null, featured_slots: parsed.featured_slots, has_analytics: parsed.has_analytics, is_active: parsed.is_active };
  const result = id ? await supabase.from('plans').update(values).eq('id', uuid.parse(id)) : await supabase.from('plans').insert(values);
  if (result.error) throw new Error('Could not save plan. Plan slugs must be unique.');
  refresh('/admin/plans', '/pricing');
}

export async function saveLocation(formData: FormData) {
  const { supabase } = await requireAdmin();
  const parsed = z.object({
    id: z.union([z.literal(''), uuid]), name: z.string().trim().min(2).max(100),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), state: z.string().trim().min(2).max(100),
    description: z.string().max(2000), latitude: z.number().min(-90).max(90).nullable(), longitude: z.number().min(-180).max(180).nullable(),
    is_active: z.boolean(), sort_order: z.number().int().min(0).max(10000), cover_image_url: z.string().url().nullable(),
  }).parse({
    id: text(formData.get('location_id')), name: text(formData.get('name')), slug: text(formData.get('slug')) || slugify(text(formData.get('name'))),
    state: text(formData.get('state')) || 'Kwara', description: text(formData.get('description')),
    latitude: text(formData.get('latitude')) ? number(formData.get('latitude')) : null, longitude: text(formData.get('longitude')) ? number(formData.get('longitude')) : null,
    is_active: checked(formData.get('is_active')), sort_order: number(formData.get('sort_order')), cover_image_url: text(formData.get('cover_image_url')) || null,
  });
  const { id, name, slug } = parsed;
  const rawImage = formData.get('cover_image');
  const image = rawImage instanceof File && rawImage.size > 0 ? rawImage : null;
  const imageResult = z.custom<File | null>((value) => value === null || (value instanceof File && value.size <= 5 * 1024 * 1024 && ['image/jpeg', 'image/png', 'image/webp'].includes(value.type))).safeParse(image);
  if (!imageResult.success) throw new Error('Cover image must be JPG, PNG or WebP under 5 MB.');
  let cover_image_url = parsed.cover_image_url;
  if (image) {
    const bytes = new Uint8Array(await image.slice(0, 12).arrayBuffer());
    const signatureValid = image.type === 'image/jpeg'
      ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
      : image.type === 'image/png'
        ? bytes.length >= 8 && bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10'
        : bytes.length === 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
    if (!signatureValid) throw new Error('The selected cover is not a valid JPG, PNG or WebP image.');
    const path = `locations/${slug}-${Date.now()}.${image.type === 'image/png' ? 'png' : image.type === 'image/webp' ? 'webp' : 'jpg'}`;
    const { error: uploadError } = await supabase.storage.from('post-covers').upload(path, await image.arrayBuffer(), { contentType: image.type, upsert: false });
    if (uploadError) throw new Error('Could not upload location cover image.');
    const { data } = supabase.storage.from('post-covers').getPublicUrl(path);
    cover_image_url = data.publicUrl;
  }
  const allowedCoverPrefix = `${publicEnv.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/post-covers/`;
  if (cover_image_url && !cover_image_url.startsWith(allowedCoverPrefix)) throw new Error('Town cover images must be stored in the public post-covers bucket.');
  const values = { name, slug, state: parsed.state, description: parsed.description || null, cover_image_url, latitude: parsed.latitude, longitude: parsed.longitude, is_active: parsed.is_active, sort_order: parsed.sort_order };
  const result = id ? await supabase.from('locations').update(values).eq('id', uuid.parse(id)) : await supabase.from('locations').insert(values);
  if (result.error) throw new Error('Could not save town. Confirm the slug is unique.');
  revalidatePublicContent('locations');
  refresh('/admin/locations', '/accommodations');
}

export async function saveSettings(formData: FormData) {
  const { supabase } = await requireAdmin();
  const early = z.object({ open: z.boolean(), max_providers: z.number().int().min(0).max(100000) }).parse({ open: checked(formData.get('early_open')), max_providers: number(formData.get('max_providers')) });
  const contact = z.object({ phone: z.string().max(40), whatsapp: z.string().max(40), email: z.string().email().or(z.literal('')), address: z.string().max(500) }).parse({ phone: text(formData.get('phone')), whatsapp: text(formData.get('whatsapp')), email: text(formData.get('email')), address: text(formData.get('address')) });
  const social = z.object({ facebook: z.string().url().or(z.literal('')), instagram: z.string().url().or(z.literal('')), x: z.string().url().or(z.literal('')), tiktok: z.string().url().or(z.literal('')) }).parse({ facebook: text(formData.get('facebook')), instagram: text(formData.get('instagram')), x: text(formData.get('x')), tiktok: text(formData.get('tiktok')) });
  for (const [key, value] of [['early_bird', early], ['site_contact', contact], ['social_links', social]] as const) {
    const { error } = await supabase.from('app_settings').upsert({ key, value });
    if (error) throw new Error(`Could not save ${key} settings.`);
  }
  refresh('/admin/settings', '/pricing', '/contact');
}

export async function publishLegal(formData: FormData) {
  const { supabase } = await requireAdmin();
  const parsed = z.object({ doc_type: z.enum(['terms', 'privacy']), version: z.string().min(1).max(30), title: z.string().min(3).max(160), content: z.string().min(20).max(100000) }).parse({ doc_type: text(formData.get('doc_type')), version: text(formData.get('version')), title: text(formData.get('title')), content: text(formData.get('content')) });
  const { error } = await supabase.rpc('admin_publish_legal_document', { p_doc_type: parsed.doc_type, p_version: parsed.version, p_title: parsed.title, p_content: parsed.content });
  if (error) throw new Error('Could not publish legal document. The version may already exist.');
  refresh('/admin/legal', '/terms', '/privacy');
}

export async function retryEmail(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = z.string().uuid().parse(text(formData.get('email_id')));
  const { error } = await supabase.from('email_outbox').update({ status: 'pending', attempts: 0, locked_at: null, last_error: null }).eq('id', id).eq('status', 'failed');
  if (error) throw new Error('Could not requeue email.');
  refresh('/admin/emails');
}
