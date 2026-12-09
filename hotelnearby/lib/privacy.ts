import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { serverEnv } from '@/lib/env.server';

function sha256(parts: string[]): string {
  return createHash('sha256').update(parts.join('\0'), 'utf8').digest('hex');
}

/** Hash an IP address with the server-held salt. Never persist the raw address. */
export function ipHash(ip: string, salt = serverEnv.IP_HASH_SALT): string {
  return sha256([ip, salt]);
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

/** Read the first syntactically valid address from trusted proxy headers. */
export function getClientIp(headers: Headers): string | null {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const candidates = forwarded.split(',').map((part) => part.trim());
    const first = candidates[0];
    if (first && isIP(first)) return first;
  }

  const realIp = headers.get('x-real-ip')?.trim();
  return realIp && isIP(realIp) ? realIp : null;
}
