import { createClient } from '@/lib/supabase/server';
import { SiteNavbar } from '@/components/layout/site-navbar';

export async function SiteNavbarServer() {
  let signedIn = false;
  let dashboardHref = '/provider';
  let accountName = 'Account';
  let accountRole: 'admin' | 'provider' = 'provider';
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      signedIn = true;
      const { data: profile } = await supabase.from('profiles').select('role, status, full_name').eq('id', user.id).maybeSingle();
      if (profile?.status === 'active') {
        accountRole = profile.role === 'admin' ? 'admin' : 'provider';
        accountName = profile.full_name || user.email || 'Account';
        dashboardHref = accountRole === 'admin' ? '/admin' : '/provider';
      } else { signedIn = false; }
    }
  } catch { /* Public navigation remains available if auth is temporarily unavailable. */ }
  return <SiteNavbar signedIn={signedIn} dashboardHref={dashboardHref} accountName={accountName} accountRole={accountRole} />;
}
