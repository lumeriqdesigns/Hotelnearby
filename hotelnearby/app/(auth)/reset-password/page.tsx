import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/auth-shell';
import { isValidRecoveryCookie, RECOVERY_COOKIE } from '@/lib/auth/recovery';
import { createClient } from '@/lib/supabase/server';
import { ResetPasswordForm } from './reset-password-form';

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false, follow: false } };

export default async function ResetPasswordPage() {
  const cookieStore = await cookies();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: { session } } = await supabase.auth.getSession();
  if (!user || !session || !isValidRecoveryCookie(cookieStore.get(RECOVERY_COOKIE)?.value, user.id, session.access_token)) redirect('/auth/link-expired');
  return <AuthShell title="Choose a new password" description="Use a strong password you have not used here before." footer={<Link href="/login" className="font-semibold text-lagoon hover:underline">Back to sign in</Link>}><ResetPasswordForm /></AuthShell>;
}
