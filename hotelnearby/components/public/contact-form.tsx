'use client';

import { useActionState } from 'react';
import { Send } from 'lucide-react';
import { submitContactMessage, type ContactFormState } from '@/app/(site)/contact/actions';

const initialState: ContactFormState = { status: 'idle', message: '' };

function FieldError({ errors, id }: { errors?: string[]; id: string }) {
  return errors?.length ? <span id={id} role="alert" className="mt-1 block text-xs text-red-700">{errors[0]}</span> : null;
}

export function ContactForm() {
  const [state, formAction, pending] = useActionState(submitContactMessage, initialState);
  return <form action={formAction} className="space-y-5">
    <div className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true"><label htmlFor="contact-website">Leave this field empty</label><input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off"/></div>
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="block text-sm font-medium text-ink">Your name<input name="name" aria-invalid={!!state.fieldErrors?.name?.length} aria-describedby={state.fieldErrors?.name?.length ? "contact-name-error" : undefined} required minLength={2} maxLength={100} autoComplete="name" className="mt-2 h-12 w-full rounded-xl border border-pine/15 bg-white px-3 outline-none focus:border-lagoon focus:ring-2 focus:ring-lagoon/15"/><FieldError id="contact-name-error" errors={state.fieldErrors?.name}/></label>
      <label className="block text-sm font-medium text-ink">Email address<input name="email" aria-invalid={!!state.fieldErrors?.email?.length} aria-describedby={state.fieldErrors?.email?.length ? "contact-email-error" : undefined} type="email" required maxLength={254} autoComplete="email" className="mt-2 h-12 w-full rounded-xl border border-pine/15 bg-white px-3 outline-none focus:border-lagoon focus:ring-2 focus:ring-lagoon/15"/><FieldError id="contact-email-error" errors={state.fieldErrors?.email}/></label>
      <label className="block text-sm font-medium text-ink">Phone number <span className="font-normal text-ink/65">(optional)</span><input name="phone" aria-invalid={!!state.fieldErrors?.phone?.length} aria-describedby={state.fieldErrors?.phone?.length ? "contact-phone-error" : undefined} type="tel" maxLength={20} autoComplete="tel" className="mt-2 h-12 w-full rounded-xl border border-pine/15 bg-white px-3 outline-none focus:border-lagoon focus:ring-2 focus:ring-lagoon/15"/><FieldError id="contact-phone-error" errors={state.fieldErrors?.phone}/></label>
      <label className="block text-sm font-medium text-ink">Subject <span className="font-normal text-ink/65">(optional)</span><input name="subject" aria-invalid={!!state.fieldErrors?.subject?.length} aria-describedby={state.fieldErrors?.subject?.length ? "contact-subject-error" : undefined} maxLength={150} className="mt-2 h-12 w-full rounded-xl border border-pine/15 bg-white px-3 outline-none focus:border-lagoon focus:ring-2 focus:ring-lagoon/15"/><FieldError id="contact-subject-error" errors={state.fieldErrors?.subject}/></label>
    </div>
    <label className="block text-sm font-medium text-ink">Your message<textarea name="message" required minLength={5} maxLength={2000} rows={6} aria-invalid={!!state.fieldErrors?.message?.length} aria-describedby={state.fieldErrors?.message?.length ? "contact-message-error" : undefined} className="mt-2 w-full resize-y rounded-xl border border-pine/15 bg-white px-3 py-3 outline-none focus:border-lagoon focus:ring-2 focus:ring-lagoon/15"/><FieldError id="contact-message-error" errors={state.fieldErrors?.message}/></label>
    {state.message && <p role="status" aria-live="polite" className={`rounded-xl p-3 text-sm ${state.status === 'success' ? 'bg-mist text-pine' : 'bg-red-50 text-red-800'}`}>{state.message}</p>}
    <button type="submit" disabled={pending} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-pine px-6 text-sm font-semibold text-white transition hover:bg-lagoon disabled:cursor-not-allowed disabled:opacity-60">{pending ? 'Sending…' : 'Send message'} <Send className="h-4 w-4"/></button>
    <p className="text-xs leading-5 text-ink/65">Please do not include passwords, payment card details or other sensitive information in this form.</p>
  </form>;
}
