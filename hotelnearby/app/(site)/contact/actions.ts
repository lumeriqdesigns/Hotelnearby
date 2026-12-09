'use server';

import 'server-only';

import { headers } from 'next/headers';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp, ipHash } from '@/lib/privacy';
import { rateLimit } from '@/lib/rate-limit';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';

export type ContactFormState = { status: 'idle' | 'success' | 'error'; message: string; fieldErrors?: Record<string, string[]> };

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(100),
  email: z.string().trim().email('Enter a valid email address.').max(254),
  phone: z.string().trim().max(20).optional().or(z.literal('')),
  subject: z.string().trim().max(150).optional().or(z.literal('')),
  message: z.string().trim().min(5, 'Please add a little more detail.').max(2000),
  website: z.string().optional(),
});

export async function submitContactMessage(_previous: ContactFormState, formData: FormData): Promise<ContactFormState> {
  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders);
  if (!ip) return { status: 'error', message: 'We could not verify this request. Please try again later.' };
  const allowed = await rateLimit('contact', ipHash(ip), RATE_LIMIT_POLICY.contact.windowSeconds, RATE_LIMIT_POLICY.contact.max);
  if (!allowed) return { status: 'error', message: 'You have sent a few messages recently. Please try again in about an hour.' };

  const parsed = contactSchema.safeParse({
    name: formData.get('name'), email: formData.get('email'), phone: formData.get('phone') ?? '',
    subject: formData.get('subject') ?? '', message: formData.get('message'), website: formData.get('website') ?? '',
  });
  if (!parsed.success) return { status: 'error', message: 'Please check the form and try again.', fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]> };

  // The hidden field is a honeypot. Return the same confirmation as a real submission.
  if (parsed.data.website) return { status: 'success', message: 'Thanks for getting in touch. Your message has been received.' };

  const supabase = createAdminClient();
  const { error } = await supabase.from('contact_messages').insert({
    name: parsed.data.name,
    email: parsed.data.email,
    phone: parsed.data.phone || null,
    subject: parsed.data.subject || null,
    message: parsed.data.message,
  });
  if (error) return { status: 'error', message: 'We could not send your message just now. Please try again shortly.' };
  return { status: 'success', message: 'Thanks for getting in touch. Your message has been received.' };
}
