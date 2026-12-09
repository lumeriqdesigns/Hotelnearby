import { createHash } from 'node:crypto';

export function paystackDedupeKey(event: string, data: Record<string, unknown>, rawBody: string): string {
  const subscription = data.subscription && typeof data.subscription === 'object' ? data.subscription as Record<string, unknown> : {};
  let identity: unknown;
  if (event === 'charge.success') identity = data.reference;
  else if (event === 'subscription.create') identity = data.subscription_code;
  else if (event === 'invoice.payment_failed') identity = data.invoice_code ?? (subscription.subscription_code ?? data.subscription_code ? `${subscription.subscription_code ?? data.subscription_code}:${data.next_payment_date ?? data.period_start ?? ''}` : null);
  else if (event === 'subscription.not_renew' || event === 'subscription.disable') {
    const code = subscription.subscription_code ?? data.subscription_code;
    identity = code ? `${code}:${data.next_payment_date ?? data.status ?? ''}` : null;
  }
  const suffix = typeof identity === 'string' && identity.length > 0
    ? identity
    : createHash('sha256').update(rawBody).digest('hex');
  return `paystack:${event}:${suffix}`.slice(0, 240);
}
