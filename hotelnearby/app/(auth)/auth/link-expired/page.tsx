import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { ForgotPasswordForm } from '@/app/(auth)/forgot-password/forgot-password-form';
import { ResendConfirmationForm } from '@/components/auth/resend-confirmation-form';

export const metadata: Metadata = { title: 'Link expired', robots: { index: false, follow: false } };

export default function AuthLinkExpiredPage() {
  return <AuthShell title="This link is no longer valid" description="The link may have expired or already been used. For your security, each link can only be used once." footer={<Link href="/login" className="font-semibold text-lagoon hover:underline">Back to sign in</Link>}>
    <div className="mt-6 space-y-6"><section><h2 className="font-semibold">Request a fresh password reset</h2><ForgotPasswordForm /></section><section className="border-t border-pine/10 pt-5"><h2 className="mb-3 font-semibold">Resend an email confirmation</h2><ResendConfirmationForm /></section></div>
  </AuthShell>;
}
