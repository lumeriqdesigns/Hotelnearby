'use client';

import { useActionState } from 'react';
import { PasswordInput } from '@/components/auth/password-input';
import { updatePassword, type ResetPasswordState } from './actions';

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState<ResetPasswordState, FormData>(updatePassword, {});
  return <form action={action} className="mt-7 space-y-5">
    {state.error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>}
    <PasswordInput name="password" label="New password" autoComplete="new-password" showGuide />
    <PasswordInput name="confirmPassword" label="Confirm new password" autoComplete="new-password" showGuide />
    <button type="submit" disabled={pending} aria-busy={pending} className="w-full rounded-xl bg-pine px-5 py-3 font-semibold text-white hover:bg-lagoon focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-saffron/60 disabled:opacity-70">{pending ? 'Updating…' : 'Update password'}</button>
  </form>;
}
