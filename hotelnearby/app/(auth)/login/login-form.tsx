'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { PasswordInput, authInputClass } from '@/components/auth/password-input';
import { signIn, type LoginState } from './actions';
import { ResendConfirmationForm } from '@/components/auth/resend-confirmation-form';

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, formAction, isPending] = useActionState<LoginState, FormData>(signIn, {});
  const [emailValue, setEmailValue] = useState('');

  return (
    <>
    <form action={formAction} className="mt-7 space-y-5">
      {notice && !state.error && (
        <p role="status" className="rounded-xl bg-[#1F7A6D]/10 px-4 py-3 text-sm text-[#0E3B35]">
          {notice}
        </p>
      )}

      {state.error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}

      <div>
        <label htmlFor="email" className="text-sm font-medium text-[#0B1F1C]">
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={254}
          value={emailValue}
          onChange={(event) => setEmailValue(event.target.value)}
          placeholder="you@example.com"
          className={`${authInputClass} mt-1.5`}
        />
      </div>

      <PasswordInput
        autoComplete="current-password"
        labelAction={
          <Link href="/forgot-password" className="text-sm font-medium text-[#1F7A6D] underline-offset-4 hover:underline">
            Forgot password?
          </Link>
        }
      />

      {next ? <input type="hidden" name="next" value={next} /> : null}

      <button
        type="submit"
        disabled={isPending}
        aria-busy={isPending}
        className="w-full rounded-xl bg-[#0E3B35] px-5 py-3 text-base font-semibold text-white shadow-sm outline-none transition hover:bg-[#145A51] focus-visible:ring-4 focus-visible:ring-[#E9B949]/60 disabled:cursor-not-allowed disabled:opacity-70 motion-reduce:transition-none"
      >
        {isPending ? 'Signing in…' : 'Sign in'}
      </button>

      <details className="group rounded-xl bg-[#0E3B35]/5 px-4 py-3 text-sm text-[#0B1F1C]/80">
        <summary className="cursor-pointer select-none font-medium text-[#0B1F1C] outline-none focus-visible:ring-4 focus-visible:ring-[#E9B949]/50">
          Need help signing in?
        </summary>
        <ul className="mt-3 list-disc space-y-1.5 pl-5">
          <li>Use the email address you registered with.</li>
          <li>Passwords are case sensitive. Tap the eye icon to check what you typed.</li>
          <li>Forgot it? Use the reset link above and we will email you a new one.</li>
          <li>No confirmation email? Check your spam folder.</li>
        </ul>
      </details>
    </form>

    {state.showResend && <div className="mt-4"><ResendConfirmationForm initialEmail={emailValue || state.email || ''} /></div>}
    </>
  );
}
