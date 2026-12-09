import 'server-only';
import { Resend } from 'resend';
import { serverEnv } from '@/lib/env.server';
import type { RenderedEmail } from './types';

let resend: Resend | null = null;

export async function sendEmail(to: string, email: RenderedEmail, idempotencyKey?: string): Promise<{ id: string | null }> {
  if (!serverEnv.RESEND_API_KEY) {
    if (process.env.NODE_ENV === 'development') {
      // Deliberately omit recipient, subject, HTML and text to keep personal data out of logs.
      console.info('[Hotelnearby email] RESEND_API_KEY is empty; email delivery skipped in development.');
      return { id: null };
    }
    throw new Error('Email delivery is not configured.');
  }
  if (!serverEnv.EMAIL_FROM) throw new Error('EMAIL_FROM must be configured before sending email.');
  resend ??= new Resend(serverEnv.RESEND_API_KEY);
  const configuredFrom = serverEnv.EMAIL_FROM.trim();
  const address = configuredFrom.match(/<([^<>]+)>/)?.[1] ?? configuredFrom;
  const from = `Hotelnearby <${address}>`;
  const result = await resend.emails.send({
    from,
    to,
    subject: email.subject,
    html: email.html,
    text: email.text,
  }, idempotencyKey ? { idempotencyKey } : undefined);
  if (result.error) throw new Error(result.error.message || 'Resend rejected the email.');
  return { id: result.data?.id ?? null };
}
