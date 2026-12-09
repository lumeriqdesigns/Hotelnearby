import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { serverEnv } from '@/lib/env.server';

function constantTimeHexMatch(expected: Buffer, candidate: string): boolean {
  if (!/^[a-f0-9]{128}$/i.test(candidate)) return false;
  const received = Buffer.from(candidate, 'hex');
  return received.length === expected.length && timingSafeEqual(expected, received);
}

/** Preferred Paystack-Signature format: HMAC-SHA512(`${timestamp}.${rawBody}`, whsec secret). */
export function verifyPaystackSigningSecret(
  rawBody: string | Buffer,
  header: string | null,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!header) return false;
  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of header.split(',')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key === 't') {
      if (timestamp !== null || !/^\d+$/.test(value)) return false;
      timestamp = Number(value);
    } else if (key === 'v1') {
      const colon = value.indexOf(':');
      if (colon > 0) signatures.push(value.slice(colon + 1));
    }
  }
  if (timestamp === null || signatures.length === 0 || Math.abs(nowSeconds - timestamp) > 300) return false;
  const secrets = [serverEnv.PAYSTACK_WEBHOOK_SECRET, serverEnv.PAYSTACK_WEBHOOK_SECRET_PREVIOUS].filter((value): value is string => Boolean(value));
  if (!secrets.length) return false;
  return secrets.some((secret) => {
    const expected = createHmac('sha512', secret).update(`${timestamp}.`).update(rawBody).digest();
    return signatures.some((signature) => constantTimeHexMatch(expected, signature));
  });
}

/** Legacy x-paystack-signature is accepted only when the new header is absent. */
export function verifyLegacyPaystackSignature(rawBody: string | Buffer, signature: string | null): boolean {
  const secret = serverEnv.PAYSTACK_SECRET_KEY;
  if (!secret || !signature || !/^[a-f0-9]{128}$/i.test(signature)) return false;
  const expected = createHmac('sha512', secret).update(rawBody).digest();
  return constantTimeHexMatch(expected, signature);
}

export function verifyPaystackWebhookSignature(
  rawBody: string | Buffer,
  headers: { paystackSignature: string | null; legacySignature: string | null },
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (headers.paystackSignature !== null) return verifyPaystackSigningSecret(rawBody, headers.paystackSignature, nowSeconds);
  return verifyLegacyPaystackSignature(rawBody, headers.legacySignature);
}
