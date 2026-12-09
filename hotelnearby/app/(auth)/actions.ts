'use server';

import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { RECOVERY_COOKIE } from '@/lib/auth/recovery';
import { createClient } from '@/lib/supabase/server';

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: 'global' });
  (await cookies()).delete(RECOVERY_COOKIE);
  redirect('/login?reason=signed-out');
}
