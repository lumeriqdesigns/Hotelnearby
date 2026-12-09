'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { fail, ok, type ActionResult } from '@/lib/result';
import { normalizeNgPhone } from '@/lib/phone';
import { getClientIp, ipHash } from '@/lib/privacy';
import { rateLimit } from '@/lib/rate-limit';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';
import { createClient } from '@/lib/supabase/server';
import { providerProfileSchema } from '@/lib/provider/schemas';

export async function saveProviderProfile(input: unknown): Promise<ActionResult<{ saved: true }>> {
  const parsed = providerProfileSchema.safeParse(input);
  if (!parsed.success) {
    return fail('Please check the highlighted fields.', Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail('Please sign in again.');
  const { data: profile } = await supabase.from('profiles').select('role,status').eq('id', user.id).maybeSingle();
  if (!profile || profile.role !== 'provider' || profile.status !== 'active') return fail('This account cannot edit a provider profile.');

  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders);
  const ipAllowed = ip ? await rateLimit('provider-onboarding', ipHash(ip), RATE_LIMIT_POLICY.providerOnboarding.windowSeconds, RATE_LIMIT_POLICY.providerOnboarding.max) : process.env.NODE_ENV === 'development';
  const userAllowed = await rateLimit('provider-onboarding', `user:${user.id}`, RATE_LIMIT_POLICY.providerOnboarding.windowSeconds, RATE_LIMIT_POLICY.providerOnboarding.max);
  if (!ipAllowed || !userAllowed) return fail('Too many profile changes. Please try again later.');

  const logoPath = parsed.data.logoPath || null;
  if (logoPath && !logoPath.startsWith(`${user.id}/`)) return fail('That logo upload does not belong to this account.');
  const { data: town } = await supabase.from('locations').select('id').eq('id', parsed.data.locationId).eq('is_active', true).maybeSingle();
  if (!town) return fail('Choose one of the available towns.', { locationId: 'Choose an active town.' });

  const contactPhone = normalizeNgPhone(parsed.data.contactPhone);
  const whatsappNumber = parsed.data.whatsappNumber ? normalizeNgPhone(parsed.data.whatsappNumber) : null;
  if (!contactPhone || (parsed.data.whatsappNumber && !whatsappNumber)) return fail('Enter valid Nigerian phone numbers.');

  // Keep the canonical profile phone aligned with the provider contact number;
  // start_free_trial() checks profiles.phone before creating the trial.
  const { error: phoneError } = await supabase.from('profiles').update({ phone: contactPhone }).eq('id', user.id);
  if (phoneError) return fail(phoneError.code === '23505' ? 'That phone number is already linked to another account.' : 'We could not save your contact phone. Please try again.');

  const { error } = await supabase.from('providers').upsert({
    id: user.id,
    business_name: parsed.data.businessName,
    description: parsed.data.description || null,
    contact_phone: contactPhone,
    whatsapp_number: whatsappNumber,
    address: parsed.data.address,
    location_id: parsed.data.locationId,
    ...(logoPath ? { logo_url: supabase.storage.from('provider-logos').getPublicUrl(logoPath).data.publicUrl } : {}),
  }, { onConflict: 'id' });
  if (error) return fail(error.code === '23505' ? 'That phone number is already in use.' : 'We could not save your business profile. Please try again.');
  revalidatePath('/provider');
  revalidatePath('/provider/profile');
  revalidatePath('/provider/onboarding');
  return ok({ saved: true });
}
