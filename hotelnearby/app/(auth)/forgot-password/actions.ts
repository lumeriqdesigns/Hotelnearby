'use server';

import { publicEnv } from '@/lib/env';
import { authRateLimit } from '@/lib/auth/rate-limit-request';
import { emailSchema } from '@/lib/auth/schemas';
import { createClient } from '@/lib/supabase/server';

export type ForgotPasswordState = { message?: string; error?: string };
const NEUTRAL = 'If an account exists for that email, we will send a password reset link. Check your inbox and spam folder.';

export async function requestPasswordReset(_previous: ForgotPasswordState, formData: FormData): Promise<ForgotPasswordState> {
  const email = emailSchema.safeParse(String(formData.get('email') ?? ''));
  if (!email.success) return { error: 'Enter a valid email address.' };
  if (!(await authRateLimit('password-reset', 5))) return { message: NEUTRAL };

  try {
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(email.data.toLowerCase(), {
      redirectTo: new URL('/auth/callback?next=/reset-password&type=recovery', publicEnv.NEXT_PUBLIC_SITE_URL).toString(),
    });
  } catch { /* Keep the response neutral even if the mail provider is unavailable. */ }
  return { message: NEUTRAL };
}
