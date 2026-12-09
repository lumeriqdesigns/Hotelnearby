import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { serverEnv } from '@/lib/env.server';

export const RECOVERY_COOKIE = 'hn_recovery';
const MAX_AGE_SECONDS = 15 * 60;

function tokenFingerprint(accessToken: string): string {
  return createHash('sha256').update(accessToken).digest('hex');
}

function signature(timestamp: string, userId: string, fingerprint: string): string {
  return createHmac('sha256', serverEnv.IP_HASH_SALT)
    .update(`hotelnearby:recovery:${timestamp}:${userId}:${fingerprint}`)
    .digest('hex');
}

/** Bind the short-lived recovery marker to the exact session created by the recovery PKCE exchange. */
export function createRecoveryCookieValue(userId: string, accessToken: string, now = Date.now()): string {
  const timestamp = String(Math.floor(now / 1000));
  const fingerprint = tokenFingerprint(accessToken);
  return `${timestamp}.${userId}.${fingerprint}.${signature(timestamp, userId, fingerprint)}`;
}

export function isValidRecoveryCookie(value: string | undefined, userId: string, accessToken: string, now = Date.now()): boolean {
  if (!value || !userId || !accessToken) return false;
  const [timestamp, cookieUserId, fingerprint, supplied, extra] = value.split('.');
  if (!timestamp || !cookieUserId || !fingerprint || !supplied || extra || cookieUserId !== userId || !/^\d+$/.test(timestamp)) return false;
  const issuedAt = Number(timestamp);
  const current = Math.floor(now / 1000);
  if (!Number.isSafeInteger(issuedAt) || issuedAt > current + 30 || current - issuedAt > MAX_AGE_SECONDS) return false;
  const expectedFingerprint = tokenFingerprint(accessToken);
  if (fingerprint !== expectedFingerprint) return false;
  const expected = Buffer.from(signature(timestamp, userId, fingerprint), 'hex');
  const actual = Buffer.from(supplied, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const recoveryCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: MAX_AGE_SECONDS,
};
