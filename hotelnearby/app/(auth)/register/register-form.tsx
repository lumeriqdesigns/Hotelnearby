'use client';

import Link from 'next/link';
import { useActionState, useState, type FormEvent } from 'react';
import { PasswordInput, authInputClass } from '@/components/auth/password-input';
import { registerSchema } from '@/lib/auth/schemas';
import { registerProvider, type RegisterState } from './actions';

const initial: RegisterState = {};

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(registerProvider, initial);
  const [clientError, setClientError] = useState('');
  const [clientFields, setClientFields] = useState<Record<string, string>>({});

  function validate(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const parsed = registerSchema.safeParse(Object.fromEntries(data.entries()));
    if (!parsed.success) {
      event.preventDefault();
      setClientError('Check the highlighted fields and try again.');
      setClientFields(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
    } else {
      setClientError('');
      setClientFields({});
    }
  }

  const errors = { ...state.fieldErrors, ...clientFields };
  const alert = clientError || state.error;
  const field = (name: string) => errors?.[name] ? <p id={`${name}-error`} className="mt-1 text-sm text-red-700">{errors[name]}</p> : null;

  return <form action={formAction} onSubmit={validate} className="mt-7 space-y-4">
    {alert && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{alert}</p>}
    <div><label htmlFor="fullName" className="text-sm font-medium">Full name</label><input id="fullName" name="fullName" autoComplete="name" required maxLength={100} aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? "fullName-error" : undefined} className={`${authInputClass} mt-1.5`} />{field('fullName')}</div>
    <div><label htmlFor="businessName" className="text-sm font-medium">Business name</label><input id="businessName" name="businessName" autoComplete="organization" required maxLength={120} aria-invalid={!!errors.businessName} aria-describedby={errors.businessName ? "businessName-error" : undefined} className={`${authInputClass} mt-1.5`} />{field('businessName')}</div>
    <div><label htmlFor="phone" className="text-sm font-medium">Nigerian phone number</label><input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="0803 123 4567" required maxLength={30} aria-describedby={errors.phone ? "phone-hint phone-error" : "phone-hint"} aria-invalid={!!errors.phone} className={`${authInputClass} mt-1.5`} /><p id="phone-hint" className="mt-1 text-xs text-ink/65">e.g. 0803 123 4567</p>{field('phone')}</div>
    <div><label htmlFor="email" className="text-sm font-medium">Email address</label><input id="email" name="email" type="email" inputMode="email" autoComplete="email" required maxLength={254} aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} placeholder="you@example.com" className={`${authInputClass} mt-1.5`} />{field('email')}</div>
    <div><PasswordInput id="password" name="password" label="Create password" autoComplete="new-password" showGuide describedBy={errors.password ? "password-error" : undefined} /></div>
    {field('password')}
    <div><PasswordInput id="confirmPassword" name="confirmPassword" label="Confirm password" autoComplete="new-password" showGuide describedBy={errors.confirmPassword ? "confirmPassword-error" : undefined} /></div>
    {field('confirmPassword')}
    <div className="pt-1"><label className="flex items-start gap-3 text-sm leading-6"><input name="termsAccepted" type="checkbox" required aria-invalid={!!errors.termsAccepted} aria-describedby={errors.termsAccepted ? "termsAccepted-error" : undefined} className="mt-1 h-4 w-4 rounded border-pine/30 text-lagoon focus:ring-saffron" /><span>I agree to the <Link href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-lagoon underline underline-offset-2">Terms</Link> and <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-lagoon underline underline-offset-2">Privacy Policy</Link>.</span></label>{field('termsAccepted')}</div>
    <button type="submit" disabled={pending} aria-busy={pending} className="w-full rounded-xl bg-pine px-5 py-3 text-base font-semibold text-white transition hover:bg-lagoon focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-saffron/60 disabled:cursor-not-allowed disabled:opacity-70">{pending ? 'Creating account…' : 'Create provider account'}</button>
    <p className="text-center text-xs leading-5 text-ink/65">Your provider profile is created securely. You will set up your hotel details after registration.</p>
  </form>;
}
