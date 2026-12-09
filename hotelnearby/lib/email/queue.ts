import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import type { EmailTemplateName, EmailTemplateData } from './types';

export async function queueEmail(
  to: string,
  template: EmailTemplateName,
  payload: EmailTemplateData,
  dedupeKey?: string,
): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.from('email_outbox').insert({
    to_email: to,
    template,
    payload: payload as never,
    ...(dedupeKey ? { dedupe_key: dedupeKey } : {}),
  });
  if (error && !(dedupeKey && error.code === '23505')) throw new Error('Could not queue email.');
}
