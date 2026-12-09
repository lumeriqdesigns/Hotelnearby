'use client';

import { useActionState } from 'react';
import { authInputClass } from '@/components/auth/password-input';
import { requestPasswordReset, type ForgotPasswordState } from './actions';

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<ForgotPasswordState, FormData>(requestPasswordReset, {});
  return <form action={action} className="mt-7 space-y-5">
    {state.message && <p role="status" className="rounded-xl bg-lagoon/10 px-4 py-3 text-sm text-pine">{state.message}</p>}
    {state.error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>}
    <div><label htmlFor="email" className="text-sm font-medium">Email address</label><input id="email" name="email" type="email" autoComplete="email" inputMode="email" required maxLength={254} placeholder="you@example.com" className={`${authInputClass} mt-1.5`} /></div>
    <button type="submit" disabled={pending} aria-busy={pending} className="w-full rounded-xl bg-pine px-5 py-3 font-semibold text-white hover:bg-lagoon focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-saffron/60 disabled:opacity-70">{pending ? 'Sending…' : 'Send reset link'}</button>
  </form>;
}
