'use client';

import { useActionState, useEffect, useState } from 'react';
import { authInputClass } from '@/components/auth/password-input';
import { resendConfirmation, type ResendState } from '@/app/(auth)/login/resend-action';

export function ResendConfirmationForm({ initialEmail = '' }: { initialEmail?: string }) {
  const [state, action, pending] = useActionState<ResendState, FormData>(resendConfirmation, {});
  const [email, setEmail] = useState(initialEmail);
  useEffect(() => setEmail(initialEmail), [initialEmail]);
  return <form action={action} className="space-y-3">
    <div><label htmlFor="resend-email" className="text-sm font-medium text-ink">Email address</label><input id="resend-email" name="email" type="email" autoComplete="email" inputMode="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className={`${authInputClass} mt-1.5`} /></div>
    {state.message && <p role="status" className="rounded-xl bg-lagoon/10 px-4 py-3 text-sm text-pine">{state.message}</p>}
    {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
    <button type="submit" disabled={pending} aria-busy={pending} className="w-full rounded-xl border border-pine/20 bg-white/70 px-4 py-2.5 text-sm font-semibold text-pine hover:bg-mist disabled:opacity-50">{pending ? 'Sending…' : 'Resend confirmation email'}</button>
    <p className="text-xs text-ink/65">If this address has an unconfirmed account, a new email will be sent.</p>
  </form>;
}
