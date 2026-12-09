import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/auth-shell';
import { safeNextPath, type Role } from '@/lib/auth/redirects';
import { createClient } from '@/lib/supabase/server';
import { LoginForm } from './login-form';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

const NOTICES: Record<string, string> = {
  inactive: 'This account is not active. Contact support if you think this is a mistake.',
  'signed-out': 'You have been signed out.',
  'password-updated': 'Password updated. Sign in with your new password.',
  'check-email': 'If the address can receive a confirmation email, check your inbox and spam folder before signing in.',
  'link-expired': 'That link has expired or was already used. Request a fresh link to continue.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  const { next, reason } = await searchParams;
  let displayReason = reason;

  // Already signed in? Skip the form and go where this person belongs.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, status')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.status === 'active') {
      redirect(safeNextPath(next, profile.role as Role));
    }
    await supabase.auth.signOut();
    // Reaching here means the profile is missing or not active (the active case redirected above).
    displayReason = 'inactive';
  }

  return (
    <AuthShell
      title="Sign in"
      description="Manage your hotel listings and see new enquiries."
      footer={
        <div className="space-y-2">
          <p>
            New to Hotelnearby?{' '}
            <Link href="/register" className="font-semibold text-[#1F7A6D] underline-offset-4 hover:underline">
              Create a provider account
            </Link>
          </p>
          <p>
            Looking for a place to stay? You do not need an account.{' '}
            <Link href="/accommodations" className="font-semibold text-[#1F7A6D] underline-offset-4 hover:underline">
              Browse hotels
            </Link>
          </p>
        </div>
      }
    >
      <LoginForm next={next} notice={displayReason ? NOTICES[displayReason] : undefined} />
    </AuthShell>
  );
}
