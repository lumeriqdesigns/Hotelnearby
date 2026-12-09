import 'server-only';
import { headers } from 'next/headers';
import { getClientIp, ipHash } from '@/lib/privacy';
import { rateLimit } from '@/lib/rate-limit';

/** Auth endpoints fail closed when a trusted client IP cannot be determined. */
export async function authRateLimit(scope: 'signup' | 'password-reset' | 'email-resend', max: number): Promise<boolean> {
  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders) ?? (process.env.NODE_ENV === 'development' ? '127.0.0.1' : null);
  if (!ip) return false;
  try { return await rateLimit(scope, ipHash(ip), 60 * 60, max); }
  catch { return false; }
}
