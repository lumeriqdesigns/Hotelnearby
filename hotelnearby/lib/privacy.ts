import 'server-only';

import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { serverEnv } from '@/lib/env.server';

function sha256(parts: string[]): string {
  return createHash('sha256').update(parts.join('\0'), 'utf8').digest('hex');
}

/** Hash an IP address with the server-held salt. Never persist the raw address. */
export function ipHash(ip: string, salt = serverEnv.IP_HASH_SALT): string {
  const testRunSalt = process.env.E2E_TEST_MODE === 'true' && process.env.GITHUB_RUN_ID ? `:${process.env.GITHUB_RUN_ID}` : '';
  return sha256([ip, `${salt}${testRunSalt}`]);
}

/** Create a daily-rotating visitor identifier; raw IP and user-agent are not stored. */
export function visitorKey(
  ip: string,
  userAgent: string,
  date = new Date(),
  salt = serverEnv.IP_HASH_SALT,
): string {
  const utcDate = date.toISOString().slice(0, 10);
  return sha256([ip, userAgent, utcDate, salt]);
}

/** Prefer the trusted edge address; ignore client-prepended forwarded values. */
export function getClientIp(headers: Headers): string | null {
  // On supported deployments x-real-ip is overwritten by the trusted edge proxy.
  // Never trust the left-most x-forwarded-for entry: clients can prepend spoofed values.
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp && isIP(realIp)) return realIp;

  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const candidates = forwarded.split(',').map((part) => part.trim());
    const trustedEdgeAddress = candidates.at(-1);
    if (trustedEdgeAddress && isIP(trustedEdgeAddress)) return trustedEdgeAddress;
  }
  const host = headers.get('host') ?? '';
  const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
  if (localHost && (process.env.NODE_ENV === 'development' || process.env.E2E_TEST_MODE === 'true')) return '127.0.0.1';
  return null;
}
