'use server';

import 'server-only';

import { revalidatePublicContent } from '@/lib/public/revalidate';

import { revalidatePath } from 'next/cache';
import { fail, ok, type ActionResult } from '@/lib/result';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';
import { rateLimit } from '@/lib/rate-limit';
import { listingSaveSchema, listingImageAddSchema, listingImageUpdateSchema, listingImageReorderSchema, listingImageDeleteSchema, listingPauseSchema, listingIdSchema, listingImageFileSchema, type ListingSaveInput } from '@/lib/listings/schemas';
import { nairaToKobo } from '@/lib/money';
import { uniqueSlug } from '@/lib/slug';

async function providerContext() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Please sign in to manage listings.' as const };
  const [{ data: profile }, { data: provider }] = await Promise.all([
    supabase.from('profiles').select('role,status').eq('id', user.id).maybeSingle(),
    supabase.from('providers').select('id').eq('id', user.id).maybeSingle(),
  ]);
  if (profile?.role !== 'provider' || profile.status !== 'active' || !provider) {
    return { error: 'Your provider account is not active or your business profile is incomplete.' as const };
  }
  if (!(await rateLimit('listing-write', `user:${user.id}`, RATE_LIMIT_POLICY.listingWrite.windowSeconds, RATE_LIMIT_POLICY.listingWrite.max))) {
    return { error: 'You have made too many listing changes. Please wait a few minutes.' as const };
  }
  return { supabase, user };
}

function friendlyDbError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('up to') && lower.includes('listing')) return 'You have reached your plan’s listing limit. Upgrade your plan to add another listing.';
  if (lower.includes('start your free trial') || lower.includes('active trial or subscription')) return 'Start a free trial or choose a plan before adding listings.';
  if (lower.includes('up to') && lower.includes('photo')) return 'You have reached the photo limit for this listing. Upgrade your plan to add more photos.';
  if (lower.includes('active trial or subscription') || lower.includes('subscription is required')) return 'An active trial or subscription is required for this action.';
  if (lower.includes('public url is locked')) return 'This listing’s public URL is locked because it has been approved.';
  if (lower.includes('only an admin can change')) return 'The listing review status can only be changed by the Hotelnearby team.';
  if (lower.includes('duplicate key') || lower.includes('listings_slug_key')) return 'That listing URL is already in use. Change the title and try again.';
  if (lower.includes('row-level security') || lower.includes('permission denied')) return 'You do not have permission to make that change.';
  return 'We could not save this listing. Please check the details and try again.';
}

export async function saveListing(input: ListingSaveInput): Promise<ActionResult<{ id: string; slug: string; status: string }>> {
  const parsed = listingSaveSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0] ?? 'form'), issue.message]));
    return fail('Please correct the highlighted listing details.', fieldErrors);
  }
  const context = await providerContext();
  if ('error' in context) return fail(String(context.error ?? 'Your provider account is not available.'));
  const { supabase, user } = context;
  const value = parsed.data;

  const { data: location } = await supabase.from('locations').select('id').eq('id', value.locationId).eq('is_active', true).maybeSingle();
  if (!location) return fail('Choose one of the currently available towns.', { locationId: 'Choose an active town.' });

  let existing: { id: string; status: string; slug: string } | null = null;
  if (value.id) {
    const { data } = await supabase.from('listings').select('id,status,slug').eq('id', value.id).eq('provider_id', user.id).maybeSingle();
    if (!data) return fail('This listing could not be found in your account.');
    existing = data;
  }

  let slug = existing?.slug ?? '';
  if (!existing || existing.status !== 'approved') {
    // Slugs are globally unique, including drafts hidden by RLS. Use service role
    // only for this boolean collision check; all writes remain session-scoped.
    const admin = createAdminClient();
    slug = await uniqueSlug(value.title, async (candidate) => {
      let query = admin.from('listings').select('id').eq('slug', candidate);
      if (value.id) query = query.neq('id', value.id);
      const { data } = await query.maybeSingle();
      return Boolean(data);
    });
  }

  const payload = {
    title: value.title,
    slug,
    type: value.type,
    location_id: value.locationId,
    address: value.address || null,
    latitude: value.latitude ?? null,
    longitude: value.longitude ?? null,
    description: value.description,
    house_rules: value.houseRules,
    room_types: value.roomTypes,
    amenities: value.amenities,
    price_from_kobo: value.priceFrom === '' || value.priceFrom === undefined ? null : nairaToKobo(value.priceFrom),
    price_to_kobo: value.priceTo === '' || value.priceTo === undefined ? null : nairaToKobo(value.priceTo),
  };

  if (existing) {
    const { error } = await supabase.from('listings').update(payload).eq('id', existing.id).eq('provider_id', user.id);
    if (error) return fail(friendlyDbError(error.message));
    revalidatePublicContent('listings');
  revalidatePath('/provider/listings');
  revalidatePath(`/provider/listings/${existing.id}`);
    return ok({ id: existing.id, slug, status: existing.status });
  }

  const { data, error } = await supabase.from('listings').insert({ ...payload, provider_id: user.id, status: 'draft' }).select('id,slug,status').single();
  if (error || !data) return fail(friendlyDbError(error?.message ?? 'insert failed'));
  revalidatePath('/provider/listings');
  return ok(data);
}

export async function addListingImage(formData: FormData): Promise<ActionResult<{ id: string; url: string }>> {
  const parsed = listingImageAddSchema.safeParse({
    listingId: formData.get('listingId'), storagePath: formData.get('storagePath'),
    alt: formData.get('alt') ?? '', position: Number(formData.get('position') ?? 0),
  });
  const fileResult = listingImageFileSchema.safeParse(formData.get('file'));
  if (!parsed.success || !fileResult.success) return fail('Choose a WebP photo smaller than 300 KB.');
  const file = fileResult.data;
  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isWebP = signature.length === 12
    && String.fromCharCode(...signature.slice(0, 4)) === 'RIFF'
    && String.fromCharCode(...signature.slice(8, 12)) === 'WEBP';
  if (!isWebP) return fail('The selected file is not a valid WebP image.');
  const input = parsed.data;
  const context = await providerContext();
  if ('error' in context) return fail(String(context.error ?? 'Your provider account is not available.'));
  const { supabase, user } = context;
  if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/i.test(input.storagePath) || !input.storagePath.startsWith(`${user.id}/`) || input.storagePath.split('/')[1] !== input.listingId) {
    return fail('The photo path is not valid for this account.');
  }
  const { data: listing } = await supabase.from('listings').select('id').eq('id', input.listingId).eq('provider_id', user.id).maybeSingle();
  if (!listing) return fail('Listing not found.');
  const { error: uploadError } = await supabase.storage.from('listing-images').upload(input.storagePath, file, { contentType: 'image/webp', upsert: false, cacheControl: '31536000' });
  if (uploadError) {
    const lower = uploadError.message.toLowerCase();
    return fail(lower.includes('row-level security') ? 'Your active trial or plan may have reached its photo allowance. Check your plan and try again.' : friendlyDbError(uploadError.message));
  }
  const { data: publicUrl } = supabase.storage.from('listing-images').getPublicUrl(input.storagePath);
  const { data, error } = await supabase.from('listing_images').insert({
    listing_id: listing.id,
    storage_path: input.storagePath,
    url: publicUrl.publicUrl,
    alt: input.alt.trim().slice(0, 180) || null,
    position: Math.max(0, Math.min(100, Math.floor(input.position))),
  }).select('id,url').single();
  if (error || !data) {
    await supabase.storage.from('listing-images').remove([input.storagePath]);
    return fail(friendlyDbError(error?.message ?? 'photo insert failed'));
  }
  const { count } = await supabase.from('listing_images').select('id', { count: 'exact', head: true }).eq('listing_id', listing.id);
  if ((count ?? 0) === 1) await supabase.from('listings').update({ cover_image_url: data.url }).eq('id', listing.id).eq('provider_id', user.id);
  revalidatePublicContent('listings');
  revalidatePath(`/provider/listings/${listing.id}`);
  revalidatePath('/provider/listings');
  return ok(data);
}

export async function updateListingImage(input: { listingId: string; imageId: string; alt: string; isCover?: boolean }): Promise<ActionResult<{ updated: true }>> {
  const parsed = listingImageUpdateSchema.safeParse(input);
  if (!parsed.success) return fail('The photo details are invalid.');
  input = parsed.data;
  const context = await providerContext();
  if ('error' in context) return fail(String(context.error ?? 'Your provider account is not available.'));
  const { supabase, user } = context;
  const { data: image } = await supabase.from('listing_images').select('id,url').eq('id', input.imageId).eq('listing_id', input.listingId).maybeSingle();
  if (!image) return fail('Photo not found.');
  const { error } = await supabase.from('listing_images').update({ alt: input.alt.trim().slice(0, 180) || null }).eq('id', image.id);
  if (error) return fail(friendlyDbError(error.message));
  if (input.isCover) {
    const { error: coverError } = await supabase.from('listings').update({ cover_image_url: image.url }).eq('id', input.listingId).eq('provider_id', user.id);
    if (coverError) return fail(friendlyDbError(coverError.message));
  }
  revalidatePublicContent('listings');
  revalidatePath(`/provider/listings/${input.listingId}`);
  revalidatePath('/provider/listings');
  return ok({ updated: true });
}

export async function reorderListingImages(listingId: string, imageIds: string[]): Promise<ActionResult<{ updated: true }>> {
  const parsed = listingImageReorderSchema.safeParse({ listingId, imageIds });
  if (!parsed.success) return fail('The photo order is invalid.');
  ({ listingId, imageIds } = parsed.data);
  const context = await providerContext();
  if ('error' in context) return fail(String(context.error ?? 'Your provider account is not available.'));
  const { supabase, user } = context;
  if (imageIds.length > 100 || new Set(imageIds).size !== imageIds.length) return fail('The photo order is invalid.');
  const { data: listing } = await supabase.from('listings').select('id').eq('id', listingId).eq('provider_id', user.id).maybeSingle();
  if (!listing) return fail('Listing not found.');
  const [{ data: images }, { count: totalImages }] = await Promise.all([
    supabase.from('listing_images').select('id,url').eq('listing_id', listingId).in('id', imageIds),
    supabase.from('listing_images').select('id', { count: 'exact', head: true }).eq('listing_id', listingId),
  ]);
  if (!images || images.length !== imageIds.length || (totalImages ?? 0) !== imageIds.length) {
    return fail('The photo order must include every photo in this listing. Refresh and try again.');
  }
  for (const [position, imageId] of imageIds.entries()) {
    const { error } = await supabase.from('listing_images').update({ position }).eq('id', imageId).eq('listing_id', listingId);
    if (error) return fail(friendlyDbError(error.message));
  }
  const cover = images.find((image) => image.id === imageIds[0]);
  if (cover) {
    const { error: coverError } = await supabase.from('listings').update({ cover_image_url: cover.url }).eq('id', listingId).eq('provider_id', user.id);
    if (coverError) return fail(friendlyDbError(coverError.message));
  }
  revalidatePublicContent('listings');
  revalidatePath(`/provider/listings/${listingId}`);
  revalidatePath('/provider/listings');
  return ok({ updated: true });
}

export async function deleteListingImage(listingId: string, imageId: string): Promise<ActionResult<{ deleted: true }>> {
  const parsed = listingImageDeleteSchema.safeParse({ listingId, imageId });
  if (!parsed.success) return fail('The photo details are invalid.');
  ({ listingId, imageId } = parsed.data);
  const context = await providerContext();
  if ('error' in context) return fail(String(context.error ?? 'Your provider account is not available.'));
  const { supabase, user } = context;
  const { data: listing } = await supabase.from('listings').select('id').eq('id', listingId).eq('provider_id', user.id).maybeSingle();
  const { data: image } = await supabase.from('listing_images').select('id,storage_path,url').eq('id', imageId).eq('listing_id', listingId).maybeSingle();
  if (!listing || !image) return fail('Photo not found.');
  const { error: storageError } = await supabase.storage.from('listing-images').remove([image.storage_path]);
  if (storageError) return fail('We could not remove the photo file. Please try again.');
  const { error } = await supabase.from('listing_images').delete().eq('id', imageId).eq('listing_id', listingId);
  if (error) return fail(friendlyDbError(error.message));
  const { data: remaining } = await supabase.from('listing_images').select('id,url').eq('listing_id', listingId).order('position');
  for (const [position, row] of (remaining ?? []).entries()) {
    const { error: positionError } = await supabase.from('listing_images').update({ position }).eq('id', row.id).eq('listing_id', listingId);
    if (positionError) return fail(friendlyDbError(positionError.message));
  }
  const { error: coverError } = await supabase.from('listings').update({ cover_image_url: remaining?.[0]?.url ?? null }).eq('id', listingId).eq('provider_id', user.id);
  if (coverError) return fail(friendlyDbError(coverError.message));
  revalidatePublicContent('listings');
  revalidatePath(`/provider/listings/${listingId}`);
  revalidatePath('/provider/listings');
  return ok({ deleted: true });
}

export async function setListingPaused(listingId: string, paused: boolean): Promise<ActionResult<{ paused: boolean }>> {
  const parsed = listingPauseSchema.safeParse({ listingId, paused });
  if (!parsed.success) return fail('The pause setting is invalid.');
  ({ listingId, paused } = parsed.data);
  const context = await providerContext();
  if ('error' in context) return fail(String(context.error ?? 'Your provider account is not available.'));
  const { supabase, user } = context;
  const { error } = await supabase.from('listings').update({ is_paused: paused }).eq('id', listingId).eq('provider_id', user.id);
  if (error) return fail(friendlyDbError(error.message));
  revalidatePublicContent('listings');
  revalidatePath('/provider/listings');
  revalidatePath(`/provider/listings/${listingId}`);
  return ok({ paused });
}

export async function deleteListing(listingId: string): Promise<ActionResult<{ deleted: true }>> {
  const parsed = listingIdSchema.safeParse(listingId);
  if (!parsed.success) return fail('The listing ID is invalid.');
  listingId = parsed.data;
  const context = await providerContext();
  if ('error' in context) return fail(String(context.error ?? 'Your provider account is not available.'));
  const { supabase, user } = context;
  const { data: listing } = await supabase.from('listings').select('id').eq('id', listingId).eq('provider_id', user.id).maybeSingle();
  if (!listing) return fail('Listing not found.');
  const { data: images } = await supabase.from('listing_images').select('storage_path').eq('listing_id', listingId);
  if (images?.length) {
    const { error: storageError } = await supabase.storage.from('listing-images').remove(images.map((image) => image.storage_path));
    if (storageError) return fail('We could not remove all listing photos. Please try again.');
  }
  const { error } = await supabase.from('listings').delete().eq('id', listingId).eq('provider_id', user.id);
  if (error) return fail(friendlyDbError(error.message));
  revalidatePublicContent('listings');
  revalidatePath('/provider/listings');
  return ok({ deleted: true });
}

export async function submitListingForReview(listingId: string): Promise<ActionResult<{ submitted: true }>> {
  const parsed = listingIdSchema.safeParse(listingId);
  if (!parsed.success) return fail('The listing ID is invalid.');
  listingId = parsed.data;
  const context = await providerContext();
  if ('error' in context) return fail(String(context.error ?? 'Your provider account is not available.'));
  const { supabase, user } = context;
  const [{ data: listing }, { count: photos }] = await Promise.all([
    supabase.from('listings').select('id,title,location_id,description,price_from_kobo,status').eq('id', listingId).eq('provider_id', user.id).maybeSingle(),
    supabase.from('listing_images').select('id', { count: 'exact', head: true }).eq('listing_id', listingId),
  ]);
  if (!listing) return fail('Listing not found.');
  if (listing.status === 'approved') return fail('This listing is already live.');
  if (listing.status === 'pending') return fail('Your listing is already in review.');
  const missing = [
    !listing.title.trim() && 'title',
    !listing.location_id && 'town',
    (listing.description?.trim().length ?? 0) < 80 && 'a description of at least 80 characters',
    (photos ?? 0) < 3 && 'at least 3 photos',
    listing.price_from_kobo == null && 'a nightly price',
  ].filter(Boolean);
  if (missing.length) return fail(`Before submitting, add ${missing.join(', ')}.`);
  const { error } = await supabase.from('listings').update({ status: 'pending' }).eq('id', listingId).eq('provider_id', user.id);
  if (error) return fail(friendlyDbError(error.message));
  revalidatePublicContent('listings');
  revalidatePath('/provider/listings');
  revalidatePath(`/provider/listings/${listingId}`);
  return ok({ submitted: true });
}
