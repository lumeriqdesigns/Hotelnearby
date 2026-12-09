import { NextResponse } from 'next/server';
import { isAuthorizedCronRequest } from '@/lib/email/cron-auth';
import { processOutbox } from '@/lib/email/process-outbox';
import { processPendingPaystackWebhooks } from '@/lib/paystack/process-webhooks';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const [result, webhooks] = await Promise.all([processOutbox(50), processPendingPaystackWebhooks(10)]);
    return NextResponse.json({ ok: true, email_outbox: result, paystack_webhooks: webhooks });
  } catch {
    return NextResponse.json({ ok: false, error: 'Email outbox processing failed.' }, { status: 500 });
  }
}
