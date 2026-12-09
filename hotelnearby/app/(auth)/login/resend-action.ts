'use server';

import { publicEnv } from '@/lib/env';
import { authRateLimit } from '@/lib/auth/rate-limit-request';
import { emailSchema } from '@/lib/auth/schemas';
import { createClient } from '@/lib/supabase/server';

export type ResendState = { message?: string; error?: string };
const NEUTRAL = 'If this address has an unconfirmed account, a new confirmation email will be sent.';

export async function resendConfirmation(_previous: ResendState, formData: FormData): Promise<ResendState> {
  const parsed = emailSchema.safeParse(String(formData.get('email') ?? ''));
  if (!parsed.success) return { error: 'Enter a valid email address first.' };
  if (!(await authRateLimit('email-resend', 5))) return { message: NEUTRAL };
  try {
    const supabase = await createClient();
    await supabase.auth.resend({
      type: 'signup',
      email: parsed.data.toLowerCase(),
      options: { emailRedirectTo: new URL('/auth/callback', publicEnv.NEXT_PUBLIC_SITE_URL).toString() },
    });
  } catch { /* Do not expose whether an account exists or whether delivery succeeded. */ }
  return { message: NEUTRAL };
}
