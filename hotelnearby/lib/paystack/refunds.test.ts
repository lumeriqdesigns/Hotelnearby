import { describe, expect, it } from 'vitest';
import { paystackRefundStatus, refundAmountKobo, shouldAdvanceRefundStatus } from './refunds';

describe('Paystack refund lifecycle', () => {
  it.each([
    ['refund.pending', 'pending'],
    ['refund.processing', 'processing'],
    ['refund.needs-attention', 'needs-attention'],
    ['refund.failed', 'failed'],
    ['refund.processed', 'processed'],
  ])('maps %s to %s', (event, expected) => {
    expect(paystackRefundStatus(event)).toBe(expected);
  });

  it('uses a known payload status for an unknown event', () => {
    expect(paystackRefundStatus('refund.updated', 'processed')).toBe('processed');
  });

  it('rejects unknown refund statuses and invalid kobo amounts', () => {
    expect(paystackRefundStatus('refund.updated', 'complete')).toBeNull();
    expect(refundAmountKobo('12.5')).toBeNull();
    expect(refundAmountKobo(-1)).toBeNull();
    expect(refundAmountKobo(Number.MAX_SAFE_INTEGER + 1)).toBeNull();
  });

  it('does not let a delayed earlier event regress a later refund state', () => {
    expect(shouldAdvanceRefundStatus('processed', 'pending')).toBe(false);
    expect(shouldAdvanceRefundStatus('processing', 'pending')).toBe(false);
    expect(shouldAdvanceRefundStatus('failed', 'processed')).toBe(true);
    expect(shouldAdvanceRefundStatus(null, 'pending')).toBe(true);
  });

  it('accepts integer amounts as numbers or digit strings', () => {
    expect(refundAmountKobo(250000)).toBe(250000);
    expect(refundAmountKobo('250000')).toBe(250000);
  });
});
