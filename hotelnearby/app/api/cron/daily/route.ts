import 'server-only';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp, ipHash } from '@/lib/privacy';
import { rateLimit } from '@/lib/rate-limit';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';
import { isAuthorizedCronRequest } from '@/lib/email/cron-auth';
import { processOutbox } from '@/lib/email/process-outbox';
import { processEarlyBirdExpirations, queueEarlyBirdConfirmationEmails } from '@/lib/billing/transitions';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request: Request) {
  const sourceIp = getClientIp(request.headers);
  if (!sourceIp || !(await rateLimit('cron-ip', ipHash(sourceIp), RATE_LIMIT_POLICY.cronIp.windowSeconds, RATE_LIMIT_POLICY.cronIp.max))) return NextResponse.json({ ok: false }, { status: 429 });
  if (!isAuthorizedCronRequest(request)) return NextResponse.json({ ok: false }, { status: 401 });
  if (!(await rateLimit('cron-daily', ipHash('system:cron-daily'), RATE_LIMIT_POLICY.cronDaily.windowSeconds, RATE_LIMIT_POLICY.cronDaily.max))) return NextResponse.json({ ok: false }, { status: 429 });
  const admin = createAdminClient();
  const [{ data: expired, error: expireError }, { data: pruned, error: pruneError }, { data: queued, error: queueError }] = await Promise.all([
    admin.rpc('expire_subscriptions'),
    admin.rpc('prune_rate_limits'),
    admin.rpc('queue_daily_subscription_emails'),
  ]);
  if (expireError || pruneError || queueError) {
    return NextResponse.json({ ok: false, error: 'One or more daily maintenance tasks failed.' }, { status: 500 });
  }
  let emailProcessing: Awaited<ReturnType<typeof processOutbox>> | null = null;
  try { emailProcessing = await processOutbox(50); } catch { /* The email sweep route will retry the outbox. */ }
  let earlyBirdTransitions: Awaited<ReturnType<typeof processEarlyBirdExpirations>> | null = null;
  let earlyBirdConfirmationsQueued = 0;
  try { earlyBirdTransitions = await processEarlyBirdExpirations(); } catch { /* Next daily run retries scheduled conversions. */ }
  try { earlyBirdConfirmationsQueued = await queueEarlyBirdConfirmationEmails(); } catch { /* Next daily run retries confirmation notices. */ }
  const reminderCounts = queued && typeof queued === 'object' ? queued as Record<string, number> : {};
  return NextResponse.json({
    ok: true,
    subscriptions_expired: expired ?? 0,
    rate_limits_pruned: pruned ?? 0,
    trial_ending_queued: reminderCounts.trial_ending_queued ?? 0,
    early_bird_ending_queued: reminderCounts.early_bird_ending_queued ?? 0,
    email_processing: emailProcessing,
    early_bird_transitions: earlyBirdTransitions,
    early_bird_confirmations_queued: earlyBirdConfirmationsQueued,
  });
}
