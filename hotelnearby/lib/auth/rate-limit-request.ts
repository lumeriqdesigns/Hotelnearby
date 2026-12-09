import 'server-only';
import { headers } from 'next/headers';
import { getClientIp, ipHash } from '@/lib/privacy';
import { rateLimit } from '@/lib/rate-limit';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';

/** Auth endpoints fail closed when a trusted client IP cannot be determined. */
export async function authRateLimit(scope: 'signup' | 'login' | 'password-reset' | 'email-resend'): Promise<boolean> {
  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders);
  if (!ip) return false;
  const localE2E = process.env.E2E_TEST_MODE === 'true' && /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(requestHeaders.get('host') ?? '');
  const policyKey = scope === 'password-reset' ? 'passwordReset' : scope === 'email-resend' ? 'emailResend' : scope;
  const policy = RATE_LIMIT_POLICY[policyKey];
  const effectiveMax = localE2E && (scope === 'login' || scope === 'signup') ? Math.max(policy.max, 100) : policy.max;
  try { return await rateLimit(scope, ipHash(ip), policy.windowSeconds, effectiveMax); }
  catch { return false; }
}
