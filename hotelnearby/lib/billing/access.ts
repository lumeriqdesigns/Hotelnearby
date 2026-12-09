export type SubscriptionAccessShape = {
  status: 'trialing' | 'active' | 'past_due' | 'cancelled' | 'expired';
  trial_ends_at?: string | null;
  current_period_end?: string | null;
};

/** Mirrors public.subscription_has_access() for server-rendered UI gates. */
export function hasSubscriptionAccess(
  subscription: SubscriptionAccessShape | null | undefined,
  now = Date.now(),
): boolean {
  if (!subscription) return false;
  const trialEnd = subscription.trial_ends_at ? Date.parse(subscription.trial_ends_at) : Number.NaN;
  const periodEnd = subscription.current_period_end ? Date.parse(subscription.current_period_end) : Number.NaN;

  switch (subscription.status) {
    case 'trialing':
      return Number.isFinite(trialEnd) && trialEnd > now;
    case 'active':
      return !subscription.current_period_end || (Number.isFinite(periodEnd) && periodEnd > now);
    case 'past_due':
      return Number.isFinite(periodEnd) && periodEnd + 5 * 86400000 > now;
    case 'cancelled':
      return Number.isFinite(periodEnd) && periodEnd > now;
    default:
      return false;
  }
}
