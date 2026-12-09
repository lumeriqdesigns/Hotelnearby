export type PaystackRefundStatus = 'pending' | 'processing' | 'needs-attention' | 'failed' | 'processed';

const eventStatuses: Record<string, PaystackRefundStatus> = {
  'refund.pending': 'pending',
  'refund.processing': 'processing',
  'refund.needs-attention': 'needs-attention',
  'refund.failed': 'failed',
  'refund.processed': 'processed',
};

export function paystackRefundStatus(event: string, payloadStatus?: unknown): PaystackRefundStatus | null {
  const fromEvent = eventStatuses[event];
  if (fromEvent) return fromEvent;
  if (payloadStatus === 'pending' || payloadStatus === 'processing' || payloadStatus === 'needs-attention' || payloadStatus === 'failed' || payloadStatus === 'processed') {
    return payloadStatus;
  }
  return null;
}

export function refundAmountKobo(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !/^\d+$/.test(value)) return null;
  const amount = Number(value);
  return Number.isSafeInteger(amount) && amount >= 0 ? amount : null;
}

const refundRank: Record<PaystackRefundStatus, number> = {
  pending: 1,
  processing: 2,
  'needs-attention': 2,
  failed: 3,
  processed: 4,
};

/** Prevent delayed/replayed earlier lifecycle events from overwriting a later refund state. */
export function shouldAdvanceRefundStatus(current: unknown, next: PaystackRefundStatus): boolean {
  if (current !== 'pending' && current !== 'processing' && current !== 'needs-attention' && current !== 'failed' && current !== 'processed') return true;
  return refundRank[next] >= refundRank[current];
}
