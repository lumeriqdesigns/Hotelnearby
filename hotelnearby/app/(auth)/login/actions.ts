'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { safeNextPath, type Role } from '@/lib/auth/redirects';
import { loginSchema } from '@/lib/auth/schemas';
import { authRateLimit } from '@/lib/auth/rate-limit-request';

export type LoginState = { error?: string; email?: string; showResend?: boolean };

// One message for every credential failure, so the form never reveals whether an email has an account.
const INVALID = 'Invalid email or password. Check both and try again.';

export async function signIn(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  const email = typeof formData.get('email') === 'string' ? String(formData.get('email')).trim().toLowerCase().slice(0, 254) : '';
  const next = typeof formData.get('next') === 'string' ? String(formData.get('next')) : '';
  if (!parsed.success) return { error: INVALID, email };
  if (!(await authRateLimit('login'))) return { error: 'Too many sign-in attempts. Please wait and try again.', email };

  const supabase = await createClient();
  let data: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>['data'];
  let error: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>['error'];
  try {
    const result = await supabase.auth.signInWithPassword({ email: parsed.data.email.toLowerCase(), password: parsed.data.password });
    data = result.data;
    error = result.error;
  } catch {
    return { error: INVALID, email, showResend: true };
  }

  if (error || !data.user) {
    // Keep every credential failure identical, including unconfirmed addresses.
    return { error: INVALID, email, showResend: true };
  }

  // The role lives in the database. Admin access exists only if someone granted it in Supabase.
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, status')
    .eq('id', data.user.id)
    .maybeSingle();

  if (!profile || profile.status !== 'active') {
    await supabase.auth.signOut();
    return { error: 'This account is not active. Contact support if you think this is a mistake.', email };
  }

  // redirect() works by throwing, so it must stay outside any try/catch.
  redirect(safeNextPath(next, profile.role as Role));
}
