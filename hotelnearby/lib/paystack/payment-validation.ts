export type ChargeValidationInput = {
  status: string;
  currency: string;
  amount: number;
  eventAmount: number;
  expectedAmount: number;
  planCode?: string | null;
  expectedPlanCode?: string | null;
  metadata?: Record<string, unknown>;
  expectedMetadata?: { provider_id: string; plan_slug: string; is_early_bird: boolean };
};

/** Returns a safe reason when a signed/verified Paystack charge cannot grant access. */
export function chargeMismatch(input: ChargeValidationInput): string | null {
  if (input.status !== 'success') return 'transaction_not_successful';
  if (input.currency !== 'NGN') return 'currency_mismatch';
  if (!Number.isSafeInteger(input.amount) || input.amount < 0 || input.amount !== input.expectedAmount || input.eventAmount !== input.amount) return 'amount_mismatch';
  if (input.planCode && input.expectedPlanCode && input.planCode !== input.expectedPlanCode) return 'plan_code_mismatch';
  if (input.expectedMetadata) {
    const meta = input.metadata ?? {};
    if (meta.provider_id !== input.expectedMetadata.provider_id || meta.plan_slug !== input.expectedMetadata.plan_slug || Boolean(meta.is_early_bird) !== input.expectedMetadata.is_early_bird) return 'checkout_metadata_mismatch';
  }
  return null;
}
