'use server';
import { after } from 'next/server';

import { redirect } from 'next/navigation';
import { publicEnv } from '@/lib/env';
import { authRateLimit } from '@/lib/auth/rate-limit-request';
import { registerSchema } from '@/lib/auth/schemas';
import { normalizeNgPhone } from '@/lib/phone';
import { createClient } from '@/lib/supabase/server';
import { queueEmail } from '@/lib/email/queue';
import { processOutbox } from '@/lib/email/process-outbox';

export type RegisterState = { error?: string; fieldErrors?: Record<string, string> };

export async function registerProvider(_previous: RegisterState, formData: FormData): Promise<RegisterState> {
  const parsed = registerSchema.safeParse({
    fullName: formData.get('fullName'),
    businessName: formData.get('businessName'),
    phone: formData.get('phone'),
    email: formData.get('email'),
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
    termsAccepted: formData.get('termsAccepted'),
  });
  if (!parsed.success) {
    return { error: 'Check the highlighted fields and try again.', fieldErrors: Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message])) };
  }

  const phone = normalizeNgPhone(parsed.data.phone);
  if (!phone) return { error: 'Enter a valid Nigerian mobile number, for example 0803 123 4567.', fieldErrors: { phone: 'Enter a valid Nigerian mobile number.' } };
  if (!(await authRateLimit('signup', 5))) {
    return { error: 'Too many sign-up attempts. Please wait and try again.' };
  }

  const supabase = await createClient();
  const { data: legal, error: legalError } = await supabase
    .from('legal_documents')
    .select('version')
    .eq('doc_type', 'terms')
    .eq('is_current', true)
    .maybeSingle();
  if (legalError || !legal?.version) return { error: 'Registration is temporarily unavailable. Please try again shortly.' };

  // Keep duplicate-email outcomes indistinguishable: every valid submission receives the same confirmation flow.
  let signUpError: { code?: string; message: string } | null = null;
  try {
    const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email.trim().toLowerCase(),
    password: parsed.data.password,
    options: {
      emailRedirectTo: new URL('/auth/callback', publicEnv.NEXT_PUBLIC_SITE_URL).toString(),
      data: {
        full_name: parsed.data.fullName,
        business_name: parsed.data.businessName,
        phone,
        terms_accepted: true,
        terms_version: legal.version,
      },
    },
    });
    signUpError = error ? { code: error.code, message: error.message } : null;
    // Only queue a welcome for a newly created identity; Supabase may return an empty identity list for duplicates.
    if (!error && data.user && (data.user.identities?.length ?? 0) > 0) {
      const newUserId = data.user.id;
      after(async () => {
        try {
          await queueEmail(parsed.data.email.trim().toLowerCase(), 'welcome', { name: parsed.data.fullName }, `welcome:${newUserId}`);
          await processOutbox(5);
        } catch { /* Welcome delivery is best effort; the outbox cron will retry. */ }
      });
    }
  } catch {
    return { error: 'We could not complete registration right now. Please try again shortly.' };
  }
  const isDuplicateEmail = signUpError?.code === 'user_already_exists' || signUpError?.code === 'email_exists' || /already (registered|exists)/i.test(signUpError?.message ?? '');
  if (signUpError && !isDuplicateEmail) return { error: 'We could not complete registration right now. Please try again shortly.' };

  redirect('/login?reason=check-email');
}
