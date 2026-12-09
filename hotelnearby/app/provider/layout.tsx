import type { ReactNode } from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Provider workspace', robots: { index: false, follow: false, noarchive: true } };
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export default async function ProviderRootLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile } = await supabase.from('profiles').select('role,status').eq('id', user.id).maybeSingle();
  if (!profile || profile.status !== 'active') {
    await supabase.auth.signOut();
    redirect('/login?reason=inactive');
  }
  if (profile.role !== 'provider') redirect('/admin');
  return <div className="min-h-dvh bg-[#F4F7F5]">{children}</div>;
}
