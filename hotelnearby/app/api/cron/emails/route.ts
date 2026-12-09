import 'server-only';
import { NextResponse } from 'next/server';
import { isAuthorizedCronRequest } from '@/lib/email/cron-auth';
import { processOutbox } from '@/lib/email/process-outbox';
import { processPendingPaystackWebhooks } from '@/lib/paystack/process-webhooks';
import { getClientIp, ipHash } from '@/lib/privacy';
import { rateLimit } from '@/lib/rate-limit';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request: Request) {
  const sourceIp = getClientIp(request.headers);
  if (!sourceIp || !(await rateLimit('cron-ip', ipHash(sourceIp), RATE_LIMIT_POLICY.cronIp.windowSeconds, RATE_LIMIT_POLICY.cronIp.max))) return NextResponse.json({ ok: false }, { status: 429 });
  if (!isAuthorizedCronRequest(request)) return NextResponse.json({ ok: false }, { status: 401 });
  if (!(await rateLimit('cron-emails', ipHash('system:cron-emails'), RATE_LIMIT_POLICY.cronEmails.windowSeconds, RATE_LIMIT_POLICY.cronEmails.max))) return NextResponse.json({ ok: false }, { status: 429 });
  try {
    const [result, webhooks] = await Promise.all([processOutbox(50), processPendingPaystackWebhooks(10)]);
    return NextResponse.json({ ok: true, email_outbox: result, paystack_webhooks: webhooks });
  } catch {
    return NextResponse.json({ ok: false, error: 'Email outbox processing failed.' }, { status: 500 });
  }
}
