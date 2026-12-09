import { createHmac } from 'node:crypto';
import { describe, expect, it, beforeEach, vi } from 'vitest';

vi.mock('server-only', () => ({}));

process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'test-service-role-key';
process.env.IP_HASH_SALT ??= 'test-ip-hash-salt-that-is-long-enough';
process.env.PAYSTACK_SECRET_KEY = 'sk_test_unit_secret';
process.env.PAYSTACK_WEBHOOK_SECRET = 'whsec_test_current';
process.env.PAYSTACK_WEBHOOK_SECRET_PREVIOUS = 'whsec_test_previous';

const { verifyPaystackSigningSecret, verifyLegacyPaystackSignature, verifyPaystackWebhookSignature } = await import('./webhook-signature');

describe('Paystack webhook signature verification', () => {
  const raw = '{"event":"charge.success","data":{"reference":"abc"}}';
  const timestamp = 1760270400;
  const signed = (secret: string) => createHmac('sha512', secret).update(`${timestamp}.${raw}`).digest('hex');
  let legacy: string;
  beforeEach(() => { legacy = createHmac('sha512', 'sk_test_unit_secret').update(raw).digest('hex'); });
  it('accepts the timestamped Paystack-Signature header', () => {
    const header = `t=${timestamp},v1=whk_test:${signed('whsec_test_current')}`;
    expect(verifyPaystackSigningSecret(raw, header, timestamp)).toBe(true);
  });
  it('accepts either signature during signing-secret rotation', () => {
    const header = `t=${timestamp},v1=whk_old:${signed('whsec_test_previous')},v1=whk_new:${signed('whsec_test_current')}`;
    expect(verifyPaystackSigningSecret(raw, header, timestamp)).toBe(true);
  });
  it('rejects stale timestamps and changed bodies', () => {
    expect(verifyPaystackSigningSecret(raw, `t=${timestamp},v1=whk_test:${signed('whsec_test_current')}`, timestamp + 301)).toBe(false);
    expect(verifyPaystackSigningSecret(`${raw} `, `t=${timestamp},v1=whk_test:${signed('whsec_test_current')}`, timestamp)).toBe(false);
  });
  it('accepts the legacy header during migration', () => expect(verifyLegacyPaystackSignature(raw, legacy)).toBe(true));
  it('rejects forged or malformed signatures', () => {
    expect(verifyLegacyPaystackSignature(raw, '0'.repeat(128))).toBe(false);
    expect(verifyPaystackSigningSecret(raw, `t=${timestamp},v1=whk_test:${'0'.repeat(128)}`, timestamp)).toBe(false);
  });
  it('does not fall back to the legacy header when a new header is present but invalid', () => {
    expect(verifyPaystackWebhookSignature(raw, { paystackSignature: 'invalid', legacySignature: legacy }, timestamp)).toBe(false);
  });
});
