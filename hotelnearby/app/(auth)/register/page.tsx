import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/auth-shell';
import { RegisterForm } from './register-form';
import { createClient } from '@/lib/supabase/server';
import { homeForRole, type Role } from '@/lib/auth/redirects';

export const metadata: Metadata = { title: 'Create a provider account', robots: { index: false, follow: false } };

export default async function RegisterPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data: profile } = await supabase.from('profiles').select('role, status').eq('id', user.id).maybeSingle();
    if (profile?.status === 'active') redirect(homeForRole(profile.role as Role));
  }
  return <AuthShell title="Create your provider account" description="Help nearby guests discover your hotel and contact you directly." footer={<p>Already have an account? <Link href="/login" className="font-semibold text-lagoon underline-offset-4 hover:underline">Sign in</Link></p>}><RegisterForm /></AuthShell>;
}
