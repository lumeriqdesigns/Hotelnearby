import { redirect } from 'next/navigation';
import { UserMenu } from '@/components/auth/user-menu';
import { createClient } from '@/lib/supabase/server';

export async function DashboardAccountBar({ expectedRole }: { expectedRole: 'admin' | 'provider' }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile } = await supabase.from('profiles').select('full_name, role, status').eq('id', user.id).maybeSingle();
  if (!profile || profile.status !== 'active') redirect('/login?reason=inactive');
  const role = profile.role as 'admin' | 'provider';
  if (role !== expectedRole) redirect(role === 'admin' ? '/admin' : '/provider');
  return <div className="flex justify-end border-b border-pine/10 bg-white/75 px-4 py-3 backdrop-blur-xl sm:px-6"><UserMenu name={profile.full_name || user.email || 'Account'} role={role} dashboardHref={role === 'admin' ? '/admin' : '/provider'} /></div>;
}
