import 'server-only';
import { after, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { verifyPaystackWebhookSignature } from '@/lib/paystack/webhook-signature';
import { processPaystackWebhookEvent } from '@/lib/paystack/process-webhooks';
import { paystackDedupeKey } from '@/lib/paystack/dedupe';
import { readBoundedBytes } from '@/lib/security/request-body';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';
import { getClientIp, ipHash } from '@/lib/privacy';
import { rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const sourceIp = getClientIp(request.headers);
  if (!sourceIp || !(await rateLimit('paystack-webhook-ip', ipHash(sourceIp), RATE_LIMIT_POLICY.paystackWebhookIp.windowSeconds, RATE_LIMIT_POLICY.paystackWebhookIp.max))) return NextResponse.json({ ok: false }, { status: 429 });
  const boundedBytes = await readBoundedBytes(request, 1_000_000);
  if (!boundedBytes) return NextResponse.json({ ok: false }, { status: 413 });
  const rawBytes = Buffer.from(boundedBytes);
  const rawBody = rawBytes.toString('utf8');
  const paystackSignature = request.headers.get('paystack-signature');
  const legacySignature = request.headers.get('x-paystack-signature');
  if (!verifyPaystackWebhookSignature(rawBytes, { paystackSignature, legacySignature })) return NextResponse.json({ ok: false }, { status: 401 });
  if (!(await rateLimit('paystack-webhook', ipHash('system:paystack-webhook'), RATE_LIMIT_POLICY.paystackWebhook.windowSeconds, RATE_LIMIT_POLICY.paystackWebhook.max))) return NextResponse.json({ ok: false }, { status: 429 });

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid payload.');
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const event = typeof body.event === 'string' ? body.event : 'unknown';
  const data = body.data && typeof body.data === 'object' && !Array.isArray(body.data) ? body.data as Record<string, unknown> : {};
  const admin = createAdminClient();
  const { data: inserted, error } = await admin.from('webhook_events').insert({
    provider: 'paystack',
    event,
    dedupe_key: paystackDedupeKey(event, data, rawBody),
    payload: body as never,
    status: 'pending',
  }).select('id').single();
  if (error?.code === '23505') return NextResponse.json({ received: true, duplicate: true });
  if (error || !inserted) return NextResponse.json({ received: false }, { status: 503 });

  // Acknowledge Paystack immediately; the exact durable row is processed after the response.
  after(async () => {
    try { await processPaystackWebhookEvent(inserted.id); } catch { /* The cron sweep retries pending rows. */ }
  });
  return NextResponse.json({ received: true });
}
