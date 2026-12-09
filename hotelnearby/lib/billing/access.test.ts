import { describe, expect, it } from 'vitest';
import { hasSubscriptionAccess } from './access';

const now = Date.parse('2026-12-02T12:00:00.000Z');
const future = '2026-12-10T12:00:00.000Z';
const past = '2026-11-20T12:00:00.000Z';

describe('hasSubscriptionAccess', () => {
  it('requires a live trial end date', () => {
    expect(hasSubscriptionAccess({ status: 'trialing', trial_ends_at: future }, now)).toBe(true);
    expect(hasSubscriptionAccess({ status: 'trialing', trial_ends_at: past }, now)).toBe(false);
    expect(hasSubscriptionAccess({ status: 'trialing' }, now)).toBe(false);
  });
  it('allows active plans with no end date or a future end date', () => {
    expect(hasSubscriptionAccess({ status: 'active' }, now)).toBe(true);
    expect(hasSubscriptionAccess({ status: 'active', current_period_end: future }, now)).toBe(true);
    expect(hasSubscriptionAccess({ status: 'active', current_period_end: past }, now)).toBe(false);
  });
  it('allows past due only within the five-day grace period', () => {
    expect(hasSubscriptionAccess({ status: 'past_due', current_period_end: '2026-12-01T12:00:00.000Z' }, now)).toBe(true);
    expect(hasSubscriptionAccess({ status: 'past_due', current_period_end: '2026-11-26T12:00:00.000Z' }, now)).toBe(false);
  });
  it('allows cancelled access only until the paid period ends', () => {
    expect(hasSubscriptionAccess({ status: 'cancelled', current_period_end: future }, now)).toBe(true);
    expect(hasSubscriptionAccess({ status: 'cancelled', current_period_end: past }, now)).toBe(false);
  });
  it('denies expired and missing subscriptions', () => {
    expect(hasSubscriptionAccess({ status: 'expired' }, now)).toBe(false);
    expect(hasSubscriptionAccess(null, now)).toBe(false);
  });
});
