'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isValidRecoveryCookie, RECOVERY_COOKIE } from '@/lib/auth/recovery';
import { resetPasswordSchema } from '@/lib/auth/schemas';
import { createClient } from '@/lib/supabase/server';

export type ResetPasswordState = { error?: string };

export async function updatePassword(_previous: ResetPasswordState, formData: FormData): Promise<ResetPasswordState> {
  const cookieStore = await cookies();
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  const { data: { session } } = await supabase.auth.getSession();
  if (userError || !user || !session || !isValidRecoveryCookie(cookieStore.get(RECOVERY_COOKIE)?.value, user.id, session.access_token)) redirect('/auth/link-expired');
  const parsed = resetPasswordSchema.safeParse({ password: formData.get('password'), confirmPassword: formData.get('confirmPassword') });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check your password and try again.' };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: 'Your password could not be updated. Request a fresh reset link and try again.' };

  await supabase.auth.signOut({ scope: 'global' });
  cookieStore.delete(RECOVERY_COOKIE);
  redirect('/login?reason=password-updated');
}
