'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { z } from 'zod';

const enquiryIdSchema = z.string().uuid();
const enquiryStatusSchema = z.object({ enquiry_id: z.string().uuid(), status: z.enum(['contacted', 'closed', 'spam']) });

async function getProviderClient() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Please sign in to continue.');
  const [{ data: provider }, { data: profile }] = await Promise.all([
    supabase.from('providers').select('id').eq('id', user.id).maybeSingle(),
    supabase.from('profiles').select('role,status').eq('id', user.id).maybeSingle(),
  ]);
  if (!provider || profile?.role !== 'provider' || profile.status !== 'active') throw new Error('Active provider account required.');
  return { supabase, providerId: provider.id };
}

export async function markEnquiryRead(enquiryId: string) {
  const parsed = enquiryIdSchema.safeParse(enquiryId);
  if (!parsed.success) return;
  const { supabase, providerId } = await getProviderClient();
  await supabase.from('enquiries').update({ read_at: new Date().toISOString() })
    .eq('id', parsed.data).eq('provider_id', providerId).is('read_at', null);
  revalidatePath('/provider/enquiries');
}

export async function updateEnquiryStatus(formData: FormData) {
  const parsed = enquiryStatusSchema.safeParse({ enquiry_id: formData.get('enquiry_id'), status: formData.get('status') });
  if (!parsed.success) return;
  const { enquiry_id: enquiryId, status } = parsed.data;
  const { supabase, providerId } = await getProviderClient();
  await supabase.from('enquiries').update({ status: status as 'contacted' | 'closed' | 'spam' })
    .eq('id', enquiryId).eq('provider_id', providerId);
  revalidatePath('/provider/enquiries');
}
