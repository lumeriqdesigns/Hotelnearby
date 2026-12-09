import { describe, expect, it } from 'vitest';
import { graceDaysLeft, paidPeriod, planChangeType, subscriptionDisableState } from './lifecycle';

const now = Date.parse('2026-12-09T12:00:00.000Z');
describe('subscription lifecycle rules', () => {
  it('cancellation keeps paid access until the current period ends', () => {
    expect(subscriptionDisableState('2026-12-10T12:00:00.000Z', now)).toEqual({ status: 'active', cancel_at_period_end: true });
    expect(subscriptionDisableState('2026-12-08T12:00:00.000Z', now)).toEqual({ status: 'cancelled', cancel_at_period_end: true });
  });
  it('calculates the five-day payment grace period', () => {
    expect(graceDaysLeft('2026-12-10T12:00:00.000Z', now)).toBe(6);
    expect(graceDaysLeft(null, now)).toBe(0);
  });
  it('classifies plan changes by priority', () => {
    expect(planChangeType(0, 1)).toBe('upgrade');
    expect(planChangeType(1, 0)).toBe('downgrade');
  });
  it('converts a trial without resetting first_paid_at on renewals', () => {
    expect(paidPeriod(null, '2026-12-09T12:00:00.000Z')).toEqual({ first_paid_at: '2026-12-09T12:00:00.000Z', current_period_start: '2026-12-09T12:00:00.000Z' });
    expect(paidPeriod('2026-01-01T00:00:00.000Z', '2026-12-09T12:00:00.000Z').first_paid_at).toBe('2026-01-01T00:00:00.000Z');
  });
});
