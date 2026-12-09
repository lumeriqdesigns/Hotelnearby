import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { ForgotPasswordForm } from './forgot-password-form';

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return <AuthShell title="Forgot your password?" description="Enter the email address on your account and we will send a reset link." footer={<Link href="/login" className="font-semibold text-lagoon hover:underline">Back to sign in</Link>}><ForgotPasswordForm /></AuthShell>;
}
