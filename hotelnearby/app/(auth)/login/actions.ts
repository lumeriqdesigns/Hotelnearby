'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { safeNextPath, type Role } from '@/lib/auth/redirects';

export type LoginState = { error?: string; email?: string; showResend?: boolean };

// One message for every credential failure, so the form never reveals whether an email has an account.
const INVALID = 'Invalid email or password. Check both and try again.';

export async function signIn(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const next = String(formData.get('next') ?? '');

  if (!email || !password) {
    return { error: 'Enter your email and password.', email };
  }
  if (email.length > 254 || password.length > 128) {
    return { error: INVALID, email };
  }

  const supabase = await createClient();
  let data: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>['data'];
  let error: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>['error'];
  try {
    const result = await supabase.auth.signInWithPassword({ email, password });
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
