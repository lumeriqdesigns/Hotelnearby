'use server';

import { revalidatePath } from 'next/cache';
import { fail, ok, type ActionResult } from '@/lib/result';
import { createClient } from '@/lib/supabase/server';
import { z } from 'zod';

export async function startProviderTrial(planSlug: string): Promise<ActionResult<{ started: true }>> {
  const parsed = z.enum(['listed', 'featured']).safeParse(planSlug);
  if (!parsed.success) return fail('Choose an available plan.');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail('Please sign in to start your trial.');
  const { data: profile } = await supabase.from('profiles').select('role,status').eq('id', user.id).maybeSingle();
  if (!profile || profile.role !== 'provider' || profile.status !== 'active') return fail('This account cannot start a provider trial.');
  const { data: provider } = await supabase.from('providers').select('id').eq('id', user.id).maybeSingle();
  if (!provider) return fail('Complete your business profile before starting a trial.');
  const { error } = await supabase.rpc('start_free_trial', { p_plan_slug: parsed.data });
  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes('only be used once') || message.includes('already used')) return fail('Your free trial has already been used. You can still choose a paid plan to continue.');
    if (message.includes('active trial or subscription')) return fail('You already have an active trial or subscription.');
    if (message.includes('phone')) return fail('Add a valid contact phone to your business profile before starting your trial.');
    if (message.includes('terms')) return fail('Please accept the current Terms and Privacy Policy before starting your trial.');
    if (message.includes('not active')) return fail('This account is not active. Contact support if you think this is a mistake.');
    if (message.includes('only hotel providers')) return fail('Only provider accounts can start a trial.');
    if (message.includes('not available')) return fail('That plan is not available right now.');
    if (message.includes('too many free trial attempts')) return fail('Too many trial attempts. Please wait before trying again.')
    return fail('We could not start your trial. Please try again or contact support.');
  }
  revalidatePath('/provider');
  return ok({ started: true });
}
