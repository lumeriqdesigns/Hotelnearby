import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { renderTemplate } from './templates';
import { sendEmail } from './send';
import type { EmailTemplateData } from './types';

type ClaimedEmail = {
  id: string;
  to_email: string;
  template: string;
  payload: unknown;
  attempts: number;
};

export type ProcessOutboxResult = {
  claimed: number;
  sent: number;
  retried: number;
  failed: number;
};

function safeError(_error: unknown): string {
  // Store a generic diagnostic only; provider errors can echo recipient or request data.
  return 'Email rendering or delivery failed.';
}

async function enrichPayload(admin: ReturnType<typeof createAdminClient>, row: ClaimedEmail): Promise<EmailTemplateData> {
  const payload = row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
    ? row.payload as EmailTemplateData
    : {};
  if (row.template !== 'new_enquiry') return payload;

  const enquiryId = typeof payload.enquiry_id === 'string' ? payload.enquiry_id : '';
  if (!enquiryId) throw new Error('Enquiry email is missing its record reference.');
  const { data: enquiry, error: enquiryError } = await admin
    .from('enquiries')
    .select('id,listing_id,provider_id,visitor_name,visitor_phone,visitor_email,message,check_in,check_out,guests')
    .eq('id', enquiryId)
    .maybeSingle();
  if (enquiryError || !enquiry) throw new Error('Enquiry details are no longer available.');

  const [{ data: listing }, { data: provider }] = await Promise.all([
    admin.from('listings').select('title,slug').eq('id', enquiry.listing_id).maybeSingle(),
    admin.from('providers').select('business_name').eq('id', enquiry.provider_id).maybeSingle(),
  ]);
  return {
    ...payload,
    visitor_name: enquiry.visitor_name,
    visitor_phone: enquiry.visitor_phone,
    visitor_email: enquiry.visitor_email,
    message: enquiry.message,
    check_in: enquiry.check_in,
    check_out: enquiry.check_out,
    guests: enquiry.guests,
    listing_title: listing?.title ?? 'your accommodation',
    listing_slug: listing?.slug ?? null,
    business_name: provider?.business_name ?? null,
  };
}

/** Claims at most 50 rows atomically; concurrent workers never receive the same row. */
export async function processOutbox(limit = 50): Promise<ProcessOutboxResult> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc('claim_email_outbox', { p_limit: Math.min(50, Math.max(1, limit)) });
  if (error) throw new Error('Could not claim pending email notifications.');
  const rows = (data ?? []) as ClaimedEmail[];
  const result: ProcessOutboxResult = { claimed: rows.length, sent: 0, retried: 0, failed: 0 };

  for (const row of rows) {
    try {
      const payload = await enrichPayload(admin, row);
      const rendered = renderTemplate(row.template, payload);
      await sendEmail(row.to_email, rendered, `hotelnearby-outbox/${row.id}`);
    } catch (error) {
      const failed = row.attempts >= 5;
      const { error: updateError } = await admin
        .from('email_outbox')
        .update({
          status: failed ? 'failed' : 'pending',
          locked_at: null,
          last_error: safeError(error),
        })
        .eq('id', row.id)
        .eq('status', 'processing');
      if (!updateError) {
        if (failed) result.failed += 1;
        else result.retried += 1;
      }
      // No recipient, payload, rendered content or raw provider error is logged.
      continue;
    }

    // Keep a successfully delivered message claimed if this database update fails;
    // the lease recovery path handles it rather than immediately re-queuing it here.
    const { error: sentUpdateError } = await admin
      .from('email_outbox')
      .update({ status: 'sent', sent_at: new Date().toISOString(), locked_at: null, last_error: null })
      .eq('id', row.id)
      .eq('status', 'processing');
    if (!sentUpdateError) result.sent += 1;
  }
  return result;
}
