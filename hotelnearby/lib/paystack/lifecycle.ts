export function subscriptionDisableState(periodEnd: string | null, now = Date.now()): { status: 'active' | 'cancelled'; cancel_at_period_end: true } {
  const end = periodEnd ? Date.parse(periodEnd) : Number.NaN;
  return { status: Number.isFinite(end) && end > now ? 'active' : 'cancelled', cancel_at_period_end: true };
}

export function graceDaysLeft(periodEnd: string | null, now = Date.now()): number {
  const end = periodEnd ? Date.parse(periodEnd) : Number.NaN;
  if (!Number.isFinite(end)) return 0;
  return Math.max(0, Math.ceil((end + 5 * 86400000 - now) / 86400000));
}

export function planChangeType(currentPriority: number, targetPriority: number): 'upgrade' | 'downgrade' {
  return targetPriority > currentPriority ? 'upgrade' : 'downgrade';
}

export function paidPeriod(firstPaidAt: string | null, paidAt: string): { first_paid_at: string; current_period_start: string } {
  return { first_paid_at: firstPaidAt ?? paidAt, current_period_start: paidAt };
}
