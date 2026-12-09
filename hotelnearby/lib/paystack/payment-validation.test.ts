import { describe, expect, it } from 'vitest';
import { chargeMismatch } from './payment-validation';

const valid = {
  status: 'success', currency: 'NGN', amount: 400000, eventAmount: 400000, expectedAmount: 400000,
  planCode: 'PLN_EARLY', expectedPlanCode: 'PLN_EARLY',
  metadata: { provider_id: 'provider-1', plan_slug: 'listed', is_early_bird: true },
  expectedMetadata: { provider_id: 'provider-1', plan_slug: 'listed', is_early_bird: true },
};

describe('Paystack charge validation', () => {
  it('accepts a verified matching early-bird charge', () => expect(chargeMismatch(valid)).toBeNull());
  it('flags an amount that differs from the database plan price', () => expect(chargeMismatch({ ...valid, amount: 1250000, eventAmount: 1250000 })).toBe('amount_mismatch'));
  it('flags forged plan metadata', () => expect(chargeMismatch({ ...valid, metadata: { ...valid.metadata, provider_id: 'other' } })).toBe('checkout_metadata_mismatch'));
  it('flags a wrong plan code', () => expect(chargeMismatch({ ...valid, planCode: 'PLN_OTHER' })).toBe('plan_code_mismatch'));
  it('does not activate non-success or non-NGN charges', () => {
    expect(chargeMismatch({ ...valid, status: 'failed' })).toBe('transaction_not_successful');
    expect(chargeMismatch({ ...valid, currency: 'USD' })).toBe('currency_mismatch');
  });
});
