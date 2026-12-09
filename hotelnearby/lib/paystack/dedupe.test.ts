import { describe, expect, it } from 'vitest';
import { paystackDedupeKey } from './dedupe';

describe('Paystack webhook dedupe keys', () => {
  it('uses event plus transaction reference for charge.success', () => {
    expect(paystackDedupeKey('charge.success', { reference: 'ref-1' }, '{}')).toBe('paystack:charge.success:ref-1');
  });
  it('returns the same key for a repeated event', () => {
    const first = paystackDedupeKey('invoice.payment_failed', { invoice_code: 'inv-1' }, '{"a":1}');
    const second = paystackDedupeKey('invoice.payment_failed', { invoice_code: 'inv-1' }, '{"a":2}');
    expect(first).toBe(second);
  });
  it('uses a body hash when the event has no stable identifier', () => {
    expect(paystackDedupeKey('unknown', {}, '{"x":1}')).toBe(paystackDedupeKey('unknown', {}, '{"x":1}'));
  });
});
