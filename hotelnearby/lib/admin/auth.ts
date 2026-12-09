import 'server-only';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

/** Enforce the active admin role on the server before any admin page or action runs. */
export async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile, error } = await supabase
    .from('profiles').select('id, role, status').eq('id', user.id).maybeSingle();
  if (error || !profile || profile.role !== 'admin' || profile.status !== 'active') redirect('/login');
  return { user, supabase };
}
