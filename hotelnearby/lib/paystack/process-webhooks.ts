import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { queueEmail } from '@/lib/email/queue';
import { verifyTransaction, metadataObject, paystackRequest } from './client';
import { addOneMonthClamped } from './period';
import { chargeMismatch } from './payment-validation';
import { graceDaysLeft, paidPeriod, subscriptionDisableState } from './lifecycle';
import { REDACTED_WEBHOOK_PAYLOAD } from './webhook-retention';
import { paystackRefundStatus, refundAmountKobo, shouldAdvanceRefundStatus } from './refunds';

type WebhookRow = { id: string; event: string; payload: Record<string, unknown>; attempts: number };
type PaystackData = Record<string, any>;

function asObject(value: unknown): PaystackData {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as PaystackData : {};
}
function iso(value: unknown): string | null {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return null;
  return new Date(value).toISOString();
}
function monthEnd(value: string): string { return addOneMonthClamped(value).toISOString(); }
function codeFrom(value: unknown): string | null { return typeof value === 'string' && value.length > 0 ? value : null; }

async function queueProviderEmail(providerId: string, template: 'subscription_activated' | 'payment_failed' | 'subscription_cancelled', payload: Record<string, unknown>, dedupeKey: string) {
  const admin = createAdminClient();
  const { data: profile } = await admin.from('profiles').select('email,full_name').eq('id', providerId).maybeSingle();
  if (!profile?.email) return;
  await queueEmail(profile.email, template, { name: profile.full_name ?? 'there', ...payload }, dedupeKey);
}

async function handleChargeSuccess(data: PaystackData) {
  const admin = createAdminClient();
  const reference = codeFrom(data.reference);
  if (!reference) throw new Error('Successful charge has no transaction reference.');
  const verified = await verifyTransaction(reference);
  const attemptResult = await admin.from('payment_attempts').select('*').eq('reference', reference).maybeSingle();
  if (attemptResult.error) throw new Error('Could not resolve the local payment attempt.');
  const attempt = attemptResult.data;

  const subscriptionData = asObject(data.subscription ?? verified.subscription);
  const subscriptionCode = codeFrom(subscriptionData.subscription_code) ?? codeFrom(data.subscription_code);
  let subscription: any = null;
  if (subscriptionCode) {
    const { data: found } = await admin.from('subscriptions').select('*').eq('paystack_subscription_code', subscriptionCode).maybeSingle();
    subscription = found;
  }

  let transition: any = null;
  if (subscriptionCode) {
    const { data: pendingTransition } = await admin.from('subscription_transitions').select('*').eq('new_subscription_code', subscriptionCode).eq('status', 'scheduled').maybeSingle();
    transition = pendingTransition;
  }

  let transitionBaseSubscription: any = null;
  if (transition?.old_subscription_id) {
    const { data: base } = await admin.from('subscriptions').select('*').eq('id', transition.old_subscription_id).maybeSingle();
    transitionBaseSubscription = base;
  }
  let plan: any = null;
  const providerId: string | null = attempt?.provider_id ?? subscription?.provider_id ?? transition?.provider_id ?? null;
  let isEarlyBird = Boolean(attempt?.is_early_bird ?? transition?.is_early_bird ?? subscription?.is_early_bird ?? false);
  if (attempt?.plan_id) {
    const { data } = await admin.from('plans').select('*').eq('id', attempt.plan_id).maybeSingle();
    plan = data;
  } else if (transition?.new_plan_id) {
    const { data } = await admin.from('plans').select('*').eq('id', transition.new_plan_id).maybeSingle();
    plan = data;
    isEarlyBird = false;
  } else if (subscription?.plan_id) {
    const { data } = await admin.from('plans').select('*').eq('id', subscription.plan_id).maybeSingle();
    plan = data;
  }

  if (!providerId || !plan) {
    // Keep the webhook retryable for investigation; never manufacture a provider foreign key.
    throw new Error('Could not match the successful charge to a local provider and plan.');
  }

  const expectedAmount = isEarlyBird ? Number(plan.early_bird_price_kobo) : Number(plan.regular_price_kobo);
  const verifiedMetadata = metadataObject(verified.metadata ?? data.metadata);
  const expectedPlanCode = attempt?.plan_code ?? transition?.new_plan_code ?? (isEarlyBird ? plan.paystack_early_bird_plan_code : plan.paystack_plan_code);
  const eventPlan = asObject(data.plan);
  const verifiedPlan = typeof verified.plan === 'string' ? verified.plan : codeFrom(asObject(verified.plan).plan_code) ?? codeFrom(eventPlan.plan_code) ?? codeFrom(data.plan_code);
  const amount = Number(verified.amount);
  const eventAmount = Number(data.amount ?? verified.amount);
  const mismatch = chargeMismatch({
    status: verified.status,
    currency: verified.currency,
    amount,
    eventAmount,
    expectedAmount,
    planCode: verifiedPlan,
    expectedPlanCode,
    ...(attempt ? { metadata: verifiedMetadata, expectedMetadata: { provider_id: attempt.provider_id, plan_slug: plan.slug, is_early_bird: Boolean(attempt.is_early_bird) } } : {}),
  });

  if (mismatch) {
    await admin.from('payments').upsert({
      provider_id: providerId,
      subscription_id: subscription?.id ?? null,
      paystack_reference: reference,
      amount_kobo: Number.isInteger(amount) && amount >= 0 ? amount : 0,
      currency: String(verified.currency ?? data.currency ?? 'NGN'),
      status: 'failed',
      paid_at: iso(verified.paid_at ?? verified.paidAt ?? data.paid_at ?? data.paidAt),
      paystack_transaction_id: Number.isSafeInteger(verified.id) ? verified.id : null,
      flagged_reason: `Paystack charge validation failed (${mismatch}). No access was activated.`,
      metadata: { plan_slug: plan.slug, is_early_bird: isEarlyBird },
    }, { onConflict: 'paystack_reference' });
    if (attempt) await admin.from('payment_attempts').update({ status: 'flagged', completed_at: new Date().toISOString() }).eq('reference', reference);
    const emailToken = codeFrom(subscriptionData.email_token ?? data.email_token);
    if (subscriptionCode && emailToken) {
      try { await paystackRequest('/subscription/disable', { method: 'POST', body: JSON.stringify({ code: subscriptionCode, token: emailToken }) }); } catch { /* A later subscription.create event or support review can reconcile this. */ }
      if (subscription?.id) await admin.from('subscriptions').update({ cancel_at_period_end: true }).eq('id', subscription.id);
    }
    return;
  }

  const paidAt = iso(verified.paid_at ?? verified.paidAt ?? data.paid_at ?? data.paidAt) ?? new Date().toISOString();
  const { data: existingLive } = !subscription && !transition
    ? await admin.from('subscriptions').select('*').eq('provider_id', providerId).in('status', ['trialing', 'active', 'past_due']).order('created_at', { ascending: false }).limit(1).maybeSingle()
    : { data: null };
  const { data: priorPaidSubscription } = providerId
    ? await admin.from('subscriptions').select('first_paid_at').eq('provider_id', providerId).not('first_paid_at', 'is', null).order('created_at', { ascending: false }).limit(1).maybeSingle()
    : { data: null };
  const previousFirstPaidAt = subscription?.first_paid_at ?? transitionBaseSubscription?.first_paid_at ?? existingLive?.first_paid_at ?? priorPaidSubscription?.first_paid_at ?? null;
  const firstPaidAt = paidPeriod(previousFirstPaidAt, paidAt).first_paid_at;
  const periodStart = iso(subscriptionData.period_start ?? data.period_start) ?? paidAt;
  const reportedNextPayment = iso(subscriptionData.next_payment_date ?? data.next_payment_date);
  const existingPeriodEnd = subscription?.current_period_end ?? transitionBaseSubscription?.current_period_end ?? existingLive?.current_period_end ?? null;
  const periodEnd = reportedNextPayment
    ?? ((subscription?.first_paid_at || existingLive?.first_paid_at || transition) && existingPeriodEnd
      ? addOneMonthClamped(existingPeriodEnd).toISOString()
      : (existingPeriodEnd ?? monthEnd(paidAt)));
  const isFirstPaid = !previousFirstPaidAt;
  let targetSubscriptionId = subscription?.id as string | undefined;

  if (transition) {
    const { error: updateError } = await admin.from('subscriptions').update({
      plan_id: plan.id,
      status: 'active',
      is_early_bird: isEarlyBird,
      early_bird_ends_at: isEarlyBird ? (subscription?.early_bird_ends_at ?? transitionBaseSubscription?.early_bird_ends_at ?? null) : null,
      first_paid_at: firstPaidAt,
      current_period_start: periodStart,
      current_period_end: periodEnd,
      cancel_at_period_end: false,
      paystack_subscription_code: subscriptionCode,
      paystack_customer_code: transition.new_customer_code ?? codeFrom(verified.customer?.customer_code),
    }).eq('id', transition.old_subscription_id);
    if (updateError) throw new Error('Could not activate the scheduled plan change.');
    targetSubscriptionId = transition.old_subscription_id;
    await admin.from('subscription_transitions').update({ status: 'completed', completed_at: new Date().toISOString(), last_error: null }).eq('id', transition.id);
  } else if (subscription) {
    const { error: updateError } = await admin.from('subscriptions').update({
      plan_id: plan.id,
      status: 'active',
      is_early_bird: isEarlyBird,
      early_bird_ends_at: isEarlyBird ? subscription.early_bird_ends_at : null,
      first_paid_at: firstPaidAt,
      current_period_start: periodStart,
      current_period_end: periodEnd,
      cancel_at_period_end: false,
      paystack_customer_code: codeFrom(verified.customer?.customer_code) ?? subscription.paystack_customer_code,
    }).eq('id', subscription.id);
    if (updateError) throw new Error('Could not update the provider subscription.');
    targetSubscriptionId = subscription.id;
  } else if (existingLive) {
    const { error: updateError } = await admin.from('subscriptions').update({
      plan_id: plan.id, status: 'active', is_early_bird: isEarlyBird,
      early_bird_ends_at: isEarlyBird ? existingLive.early_bird_ends_at : null,
      first_paid_at: firstPaidAt,
      current_period_start: periodStart, current_period_end: periodEnd,
      cancel_at_period_end: false, paystack_subscription_code: subscriptionCode,
      paystack_customer_code: codeFrom(verified.customer?.customer_code) ?? existingLive.paystack_customer_code,
    }).eq('id', existingLive.id);
    if (updateError) throw new Error('Could not convert the provider trial to a paid plan.');
    targetSubscriptionId = existingLive.id;
  } else {
    const { data: inserted, error: insertError } = await admin.from('subscriptions').insert({
      provider_id: providerId, plan_id: plan.id, status: 'active', is_early_bird: isEarlyBird,
      first_paid_at: firstPaidAt, current_period_start: periodStart, current_period_end: periodEnd,
      paystack_subscription_code: subscriptionCode,
      paystack_customer_code: codeFrom(verified.customer?.customer_code),
    }).select('id').single();
    if (insertError || !inserted) throw new Error('Could not create the paid subscription.');
    targetSubscriptionId = inserted.id;
  }

  const authorizationCode = codeFrom(transition?.new_authorization_code ?? verified.authorization?.authorization_code ?? data.authorization?.authorization_code);
  const emailToken = codeFrom(transition?.new_email_token ?? subscriptionData.email_token ?? data.email_token);
  if (targetSubscriptionId && emailToken) {
    await admin.from('subscription_secrets').upsert({
      subscription_id: targetSubscriptionId, email_token: emailToken,
      ...(authorizationCode ? { authorization_code: authorizationCode, authorization_reusable: transition ? true : Boolean(verified.authorization?.reusable ?? data.authorization?.reusable) } : {}),
    }, { onConflict: 'subscription_id' });
  } else if (targetSubscriptionId && authorizationCode) {
    await admin.from('subscription_secrets').update({ authorization_code: authorizationCode, authorization_reusable: Boolean(verified.authorization?.reusable ?? data.authorization?.reusable) }).eq('subscription_id', targetSubscriptionId);
  }

  const { error: paymentError } = await admin.from('payments').upsert({
    provider_id: providerId,
    subscription_id: targetSubscriptionId ?? null,
    paystack_reference: reference,
    amount_kobo: amount,
    currency: 'NGN',
    status: 'success',
    paid_at: paidAt,
    paystack_transaction_id: Number.isSafeInteger(verified.id) ? verified.id : null,
    flagged_reason: null,
    metadata: { plan_slug: plan.slug, is_early_bird: isEarlyBird },
  }, { onConflict: 'paystack_reference' });
  if (paymentError) throw new Error('Could not record the successful payment.');
  if (attempt) await admin.from('payment_attempts').update({ status: 'success', completed_at: new Date().toISOString() }).eq('reference', reference);

  if (isFirstPaid && !transition) {
    await queueProviderEmail(providerId, 'subscription_activated', { plan_name: plan.name }, `subscription_activated:${reference}`);
  }
}

async function handleSubscriptionCreate(data: PaystackData) {
  const admin = createAdminClient();
  const subscriptionCode = codeFrom(data.subscription_code);
  const customer = asObject(data.customer);
  const email = codeFrom(customer.email);
  if (!subscriptionCode || !email) return;
  const { data: profile } = await admin.from('profiles').select('id').ilike('email', email).maybeSingle();
  if (!profile) return;
  const { data: transition } = await admin.from('subscription_transitions').select('id').eq('new_subscription_code', subscriptionCode).eq('status', 'scheduled').maybeSingle();
  if (transition) return; // Scheduled replacement credentials are already stored from the API response.

  const plan = asObject(data.plan);
  const planCode = codeFrom(plan.plan_code);
  const { data: attempts } = await admin.from('payment_attempts').select('*')
    .eq('provider_id', profile.id).in('status', ['pending', 'success', 'flagged'])
    .gte('created_at', new Date(Date.now() - 30 * 60 * 1000).toISOString())
    .order('created_at', { ascending: false }).limit(5);
  const matchingAttempt = (attempts ?? []).find((item) => item.plan_code === planCode);
  const relevantAttempt = matchingAttempt ?? (attempts ?? []).find((item) => item.status === 'pending' || item.status === 'flagged');
  const planId = relevantAttempt?.plan_id ?? null;
  const isMatchingPlan = Boolean(matchingAttempt);
  const { data: existingByCode } = await admin.from('subscriptions').select('id').eq('paystack_subscription_code', subscriptionCode).maybeSingle();
  const { data: currentLive } = existingByCode ? { data: null } : await admin.from('subscriptions').select('id')
    .eq('provider_id', profile.id).in('status', ['trialing', 'active', 'past_due'])
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  let subscriptionId = existingByCode?.id as string | undefined;
  const subscriptionUpdate = {
    ...(isMatchingPlan && planId ? { plan_id: planId, is_early_bird: Boolean(matchingAttempt?.is_early_bird) } : {}),
    paystack_subscription_code: subscriptionCode,
    paystack_customer_code: codeFrom(customer.customer_code),
    ...(iso(data.next_payment_date) ? { current_period_end: iso(data.next_payment_date) } : {}),
  };
  if (existingByCode) {
    await admin.from('subscriptions').update(subscriptionUpdate).eq('id', existingByCode.id);
  } else if (currentLive) {
    subscriptionId = currentLive.id;
    await admin.from('subscriptions').update(subscriptionUpdate).eq('id', currentLive.id);
  } else if (planId) {
    // A provider may skip the free trial. Keep this row non-accessible until charge.success validates it.
    const { data: inserted } = await admin.from('subscriptions').insert({
      provider_id: profile.id, plan_id: planId, status: 'expired',
      is_early_bird: isMatchingPlan ? Boolean(matchingAttempt?.is_early_bird) : false,
      paystack_subscription_code: subscriptionCode,
      paystack_customer_code: codeFrom(customer.customer_code),
      current_period_end: iso(data.next_payment_date),
    }).select('id').single();
    subscriptionId = inserted?.id;
  }
  if (!subscriptionId) return;
  const authorization = asObject(data.authorization);
  const emailToken = codeFrom(data.email_token);
  const authorizationCode = codeFrom(authorization.authorization_code);
  if (emailToken) {
    await admin.from('subscription_secrets').upsert({ subscription_id: subscriptionId, email_token: emailToken, ...(authorizationCode ? { authorization_code: authorizationCode, authorization_reusable: Boolean(authorization.reusable) } : {}) }, { onConflict: 'subscription_id' });
  } else if (authorizationCode) {
    await admin.from('subscription_secrets').update({ authorization_code: authorizationCode, authorization_reusable: Boolean(authorization.reusable) }).eq('subscription_id', subscriptionId);
  }
  // A mismatched/flagged checkout must not leave a live recurring charge behind.
  if (relevantAttempt?.status === 'flagged' && emailToken) {
    try { await paystackRequest('/subscription/disable', { method: 'POST', body: JSON.stringify({ code: subscriptionCode, token: emailToken }) }); } catch { /* Preserve the flagged payment for admin review. */ }
  }
}

async function handleInvoiceFailed(data: PaystackData, eventId: string) {
  const admin = createAdminClient();
  const subscriptionCode = codeFrom(asObject(data.subscription).subscription_code) ?? codeFrom(data.subscription_code);
  if (!subscriptionCode) return;
  let { data: subscription } = await admin.from('subscriptions').select('id,provider_id,current_period_end').eq('paystack_subscription_code', subscriptionCode).maybeSingle();
  let transitionId: string | null = null;
  if (!subscription) {
    const { data: transition } = await admin.from('subscription_transitions').select('id,old_subscription_id,new_email_token').eq('new_subscription_code', subscriptionCode).eq('status', 'scheduled').maybeSingle();
    if (transition) {
      transitionId = transition.id;
      const { data: oldSubscription } = await admin.from('subscriptions').select('id,provider_id,current_period_end').eq('id', transition.old_subscription_id).maybeSingle();
      subscription = oldSubscription;
    }
  }
  if (!subscription) return;
  const invoiceReference = codeFrom(data.invoice_code) ?? `invoice-${subscriptionCode}-${String(data.period_start ?? data.next_payment_date ?? eventId).replace(/[^A-Za-z0-9.-]/g, '')}`;
  await admin.from('payments').upsert({
    provider_id: subscription.provider_id,
    subscription_id: subscription.id,
    paystack_reference: invoiceReference,
    amount_kobo: Number.isSafeInteger(Number(data.amount)) && Number(data.amount) >= 0 ? Number(data.amount) : 0,
    currency: typeof data.currency === 'string' ? data.currency : 'NGN',
    status: 'failed',
    paid_at: null,
    metadata: { invoice_code: data.invoice_code ?? null },
  }, { onConflict: 'paystack_reference' });
  await admin.from('subscriptions').update({ status: 'past_due' }).eq('id', subscription.id);
  if (transitionId) {
    await admin.from('subscription_transitions').update({ status: 'failed', last_error: 'The first charge for the scheduled plan change failed.' }).eq('id', transitionId);
    const { data: transition } = await admin.from('subscription_transitions').select('new_email_token').eq('id', transitionId).maybeSingle();
    if (transition?.new_email_token) {
      try { await paystackRequest('/subscription/disable', { method: 'POST', body: JSON.stringify({ code: subscriptionCode, token: transition.new_email_token }) }); } catch { /* Keep the failed transition visible for admin review. */ }
    }
  }
  const graceDays = graceDaysLeft(subscription.current_period_end);
  let updatePaymentUrl: string | null = null;
  try {
    const manage = await paystackRequest<{ link?: string }>(`/subscription/${encodeURIComponent(subscriptionCode)}/manage/link`);
    updatePaymentUrl = codeFrom(manage.link);
  } catch { /* Email falls back to the Hotelnearby billing page. */ }
  await queueProviderEmail(subscription.provider_id, 'payment_failed', { grace_days_left: graceDays, update_payment_url: updatePaymentUrl }, `payment_failed:${codeFrom(data.invoice_code) ?? eventId}`);
}

async function handleRefundEvent(event: string, data: PaystackData) {
  const status = paystackRefundStatus(event, data.status);
  const transactionReference = codeFrom(data.transaction_reference) ?? codeFrom(asObject(data.transaction).reference);
  if (!status || !transactionReference) throw new Error('Paystack refund event is missing its status or original transaction reference.');
  const admin = createAdminClient();
  const { data: payment, error: lookupError } = await admin.from('payments')
    .select('id,amount_kobo,currency,refund_status')
    .eq('paystack_reference', transactionReference)
    .maybeSingle();
  if (lookupError || !payment) throw new Error('Could not match Paystack refund to an existing payment.');

  if (!shouldAdvanceRefundStatus(payment.refund_status, status)) return;
  const amount = refundAmountKobo(data.amount);
  if (amount === null) throw new Error('Paystack refund event is missing a valid amount.');
  if (typeof data.currency === 'string' && data.currency !== payment.currency) throw new Error('Paystack refund currency does not match the original payment.');
  if (amount > Number(payment.amount_kobo)) throw new Error('Paystack refund amount exceeds the original payment amount.');
  const refundReference = codeFrom(data.refund_reference) ?? codeFrom(data.reference);
  const refundedAt = iso(data.refunded_at ?? data.refundedAt);
  const { error: updateError } = await admin.from('payments').update({
    refund_status: status,
    refund_amount_kobo: amount,
    ...(refundReference ? { refund_reference: refundReference } : {}),
    ...(refundedAt ? { refunded_at: refundedAt } : {}),
  }).eq('id', payment.id);
  if (updateError) throw new Error('Could not persist Paystack refund status.');
}

async function handleSubscriptionNotice(event: string, data: PaystackData) {
  const admin = createAdminClient();
  const subscriptionCode = codeFrom(data.subscription_code) ?? codeFrom(asObject(data.subscription).subscription_code);
  if (!subscriptionCode) return;
  const { data: subscription } = await admin.from('subscriptions').select('*').eq('paystack_subscription_code', subscriptionCode).maybeSingle();
  if (!subscription) return;
  if (event === 'subscription.not_renew') {
    await admin.from('subscriptions').update({ cancel_at_period_end: true }).eq('id', subscription.id);
    return;
  }
  const cancellation = subscriptionDisableState(subscription.current_period_end);
  if (cancellation.status === 'active') {
    await admin.from('subscriptions').update({ cancel_at_period_end: true }).eq('id', subscription.id);
  } else {
    await admin.from('subscriptions').update({ status: cancellation.status, cancel_at_period_end: true }).eq('id', subscription.id);
    await queueProviderEmail(subscription.provider_id, 'subscription_cancelled', {}, `subscription_cancelled:${subscription.id}:${subscription.current_period_end ?? 'end'}`);
  }
}

async function processEvent(row: WebhookRow) {
  const data = asObject(row.payload.data);
  switch (row.event) {
    case 'charge.success': await handleChargeSuccess(data); break;
    case 'subscription.create': await handleSubscriptionCreate(data); break;
    case 'invoice.payment_failed': await handleInvoiceFailed(data, row.id); break;
    case 'refund.pending':
    case 'refund.processing':
    case 'refund.needs-attention':
    case 'refund.failed':
    case 'refund.processed': await handleRefundEvent(row.event, data); break;
    case 'subscription.not_renew':
    case 'subscription.disable': await handleSubscriptionNotice(row.event, data); break;
    default: break; // Unknown Paystack events are acknowledged and marked processed.
  }
}

/** Claim and process pending events; duplicate deliveries are prevented by webhook_events.dedupe_key. */
export async function processPaystackWebhookEvent(id: string): Promise<void> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc('claim_paystack_webhook_event', { p_id: id });
  if (error) throw new Error('Could not claim the Paystack webhook event.');
  const row = (data ?? [])[0] as unknown as WebhookRow | undefined;
  if (!row) return;
  try {
    await processEvent(row);
    const { error: updateError } = await admin.from('webhook_events').update({ status: 'processed', processed_at: new Date().toISOString(), locked_at: null, error: null, payload: REDACTED_WEBHOOK_PAYLOAD }).eq('id', row.id).eq('status', 'processing');
    if (updateError) throw new Error('Could not mark the Paystack webhook event as processed.');
  } catch {
    const terminal = row.attempts >= 5;
    await admin.from('webhook_events').update({ status: terminal ? 'failed' : 'pending', locked_at: null, error: 'Webhook processing failed; retry scheduled.', ...(terminal ? { payload: REDACTED_WEBHOOK_PAYLOAD } : {}) }).eq('id', row.id).eq('status', 'processing');
  }
}

export async function processPendingPaystackWebhooks(limit = 25): Promise<{ claimed: number; processed: number; retried: number; failed: number }> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc('claim_paystack_webhook_events', { p_limit: Math.min(50, Math.max(1, limit)) });
  if (error) throw new Error('Could not claim Paystack webhook events.');
  const rows = (data ?? []) as unknown as WebhookRow[];
  const result = { claimed: rows.length, processed: 0, retried: 0, failed: 0 };
  for (const row of rows) {
    try {
      await processEvent(row);
      const { error: updateError } = await admin.from('webhook_events').update({ status: 'processed', processed_at: new Date().toISOString(), locked_at: null, error: null, payload: REDACTED_WEBHOOK_PAYLOAD }).eq('id', row.id).eq('status', 'processing');
      if (!updateError) result.processed += 1;
    } catch (error) {
      const terminal = row.attempts >= 5;
      const { error: updateError } = await admin.from('webhook_events').update({ status: terminal ? 'failed' : 'pending', locked_at: null, error: 'Webhook processing failed; retry scheduled.', ...(terminal ? { payload: REDACTED_WEBHOOK_PAYLOAD } : {}) }).eq('id', row.id).eq('status', 'processing');
      if (!updateError) { if (terminal) result.failed += 1; else result.retried += 1; }
    }
  }
  return result;
}
