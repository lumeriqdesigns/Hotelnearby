import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { queueEmail } from '@/lib/email/queue';
import { paystackRequest } from '@/lib/paystack/client';
import { planChangeType } from '@/lib/paystack/lifecycle';

type PaystackSubscriptionResult = {
  subscription_code: string;
  email_token: string;
  customer?: number | { customer_code?: string };
  authorization?: { authorization_code?: string; reusable?: boolean };
};

async function createScheduledSubscription(args: {
  providerId: string;
  oldSubscription: Record<string, any>;
  newPlan: Record<string, any>;
  effectiveAt: string;
  transitionType: 'upgrade' | 'downgrade' | 'early_bird_expiry';
  authorizationCode: string;
  isEarlyBird: boolean;
}) {
  const admin = createAdminClient();
  const customerCode = args.oldSubscription.paystack_customer_code;
  if (!customerCode) throw new Error('A Paystack customer record is not available.');
  const newPlanCode = args.isEarlyBird ? args.newPlan.paystack_early_bird_plan_code : args.newPlan.paystack_plan_code;
  if (!newPlanCode) throw new Error('The regular Paystack plan has not been configured.');
  const created = await paystackRequest<PaystackSubscriptionResult>('/subscription', {
    method: 'POST',
    body: JSON.stringify({
      customer: customerCode,
      plan: newPlanCode,
      authorization: args.authorizationCode,
      start_date: args.effectiveAt,
    }),
  });
  if (!created.subscription_code || !created.email_token) throw new Error('Paystack did not return the scheduled subscription credentials.');

  const { error: transitionError } = await admin.from('subscription_transitions').insert({
    provider_id: args.providerId,
    old_subscription_id: args.oldSubscription.id,
    new_plan_id: args.newPlan.id,
    new_plan_code: newPlanCode,
    is_early_bird: args.isEarlyBird,
    new_subscription_code: created.subscription_code,
    new_customer_code: customerCode,
    new_email_token: created.email_token,
    new_authorization_code: args.authorizationCode,
    effective_at: args.effectiveAt,
    transition_type: args.transitionType,
    status: 'scheduled',
  });
  if (transitionError) {
    try { await paystackRequest('/subscription/disable', { method: 'POST', body: JSON.stringify({ code: created.subscription_code, token: created.email_token }) }); } catch { /* preserve original error */ }
    throw new Error('Could not save the scheduled plan change.');
  }

  const { data: oldSecret } = await admin.from('subscription_secrets').select('email_token').eq('subscription_id', args.oldSubscription.id).maybeSingle();
  if (!args.oldSubscription.paystack_subscription_code || !oldSecret?.email_token) {
    await admin.from('subscription_transitions').delete().eq('new_subscription_code', created.subscription_code);
    try { await paystackRequest('/subscription/disable', { method: 'POST', body: JSON.stringify({ code: created.subscription_code, token: created.email_token }) }); } catch { /* best effort compensation */ }
    throw new Error('The current subscription cannot be safely scheduled for cancellation.');
  }
  try {
    await paystackRequest('/subscription/disable', {
      method: 'POST',
      body: JSON.stringify({ code: args.oldSubscription.paystack_subscription_code, token: oldSecret.email_token }),
    });
  } catch {
    await admin.from('subscription_transitions').delete().eq('new_subscription_code', created.subscription_code);
    try { await paystackRequest('/subscription/disable', { method: 'POST', body: JSON.stringify({ code: created.subscription_code, token: created.email_token }) }); } catch { /* best effort compensation */ }
    throw new Error('Paystack could not schedule the current subscription to stop. No plan change was applied.');
  }
  await admin.from('subscriptions').update({ cancel_at_period_end: true }).eq('id', args.oldSubscription.id);
}

export async function scheduleProviderPlanChange(providerId: string, targetPlanSlug: string): Promise<void> {
  const admin = createAdminClient();
  const { data: subscription } = await admin.from('subscriptions').select('*').eq('provider_id', providerId).eq('status', 'active').maybeSingle();
  if (!subscription || !subscription.current_period_end || Date.parse(subscription.current_period_end) <= Date.now()) throw new Error('An active paid subscription with a future renewal date is required.');
  if (subscription.cancel_at_period_end) throw new Error('Reactivate your current subscription before scheduling a plan change.');
  const [{ data: currentPlan }, { data: targetPlan }, { data: secret }, { data: existingTransition }] = await Promise.all([
    admin.from('plans').select('*').eq('id', subscription.plan_id).maybeSingle(),
    admin.from('plans').select('*').eq('slug', targetPlanSlug).eq('is_active', true).maybeSingle(),
    admin.from('subscription_secrets').select('email_token,authorization_code,authorization_reusable').eq('subscription_id', subscription.id).maybeSingle(),
    admin.from('subscription_transitions').select('id').eq('old_subscription_id', subscription.id).eq('status', 'scheduled').maybeSingle(),
  ]);
  if (!currentPlan || !targetPlan) throw new Error('The selected plan is not available.');
  if (currentPlan.id === targetPlan.id) throw new Error('You are already on this plan.');
  if (existingTransition) throw new Error('A plan change is already scheduled for this renewal.');
  if (!secret?.authorization_code || !secret.authorization_reusable) throw new Error('Your saved payment method cannot be reused. Please contact support or start checkout again before your renewal.');
  const transitionType = planChangeType(Number(currentPlan.priority_rank), Number(targetPlan.priority_rank));
  await createScheduledSubscription({
    providerId,
    oldSubscription: subscription,
    newPlan: targetPlan,
    effectiveAt: subscription.current_period_end,
    transitionType,
    authorizationCode: secret.authorization_code,
    isEarlyBird: Boolean(subscription.is_early_bird && subscription.early_bird_ends_at && Date.parse(subscription.current_period_end) < Date.parse(subscription.early_bird_ends_at)),
  });
}

/** At the early-bird anniversary, schedule the regular plan on the saved reusable authorization. */
export async function processEarlyBirdExpirations(): Promise<{ scheduled: number; needsConfirmation: number; errors: number }> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data: subscriptions, error } = await admin.from('subscriptions').select('*')
    .in('status', ['active', 'expired']).eq('is_early_bird', true).eq('cancel_at_period_end', false)
    .is('early_bird_confirmation_due_at', null).not('early_bird_ends_at', 'is', null).lte('early_bird_ends_at', now).limit(50);
  if (error) throw new Error('Could not load early-bird subscriptions.');
  const result = { scheduled: 0, needsConfirmation: 0, errors: 0 };
  for (const subscription of subscriptions ?? []) {
    const [{ data: secret }, { data: plan }, { data: profile }, { data: transition }] = await Promise.all([
      admin.from('subscription_secrets').select('email_token,authorization_code,authorization_reusable').eq('subscription_id', subscription.id).maybeSingle(),
      admin.from('plans').select('*').eq('id', subscription.plan_id).maybeSingle(),
      admin.from('profiles').select('email,full_name').eq('id', subscription.provider_id).maybeSingle(),
      admin.from('subscription_transitions').select('id').eq('old_subscription_id', subscription.id).eq('status', 'scheduled').maybeSingle(),
    ]);
    if (transition) continue;
    if (!plan?.paystack_plan_code) { result.errors += 1; continue; }
    if (secret?.authorization_code && secret.authorization_reusable) {
      try {
        await createScheduledSubscription({
          providerId: subscription.provider_id,
          oldSubscription: subscription,
          newPlan: plan,
          effectiveAt: subscription.current_period_end && Date.parse(subscription.current_period_end) > Date.now() ? subscription.current_period_end : new Date().toISOString(),
          transitionType: 'early_bird_expiry',
          authorizationCode: secret.authorization_code,
          isEarlyBird: false,
        });
        result.scheduled += 1;
      } catch {
        if (profile?.email && secret.email_token && subscription.paystack_subscription_code) {
          try {
            if (subscription.status === 'active') await paystackRequest('/subscription/disable', { method: 'POST', body: JSON.stringify({ code: subscription.paystack_subscription_code, token: secret.email_token }) });
            await admin.from('subscriptions').update({ cancel_at_period_end: true, early_bird_confirmation_due_at: subscription.status === 'expired' ? now : (subscription.current_period_end ?? subscription.early_bird_ends_at) }).eq('id', subscription.id);
            result.needsConfirmation += 1;
          } catch { result.errors += 1; }
        } else result.errors += 1;
      }
    } else if (profile?.email) {
      if (!secret?.email_token || !subscription.paystack_subscription_code) { result.errors += 1; continue; }
      try {
        // Stop the discounted renewal at the next billing boundary while the provider confirms regular pricing.
        if (subscription.status === 'active') {
          await paystackRequest('/subscription/disable', { method: 'POST', body: JSON.stringify({ code: subscription.paystack_subscription_code, token: secret.email_token }) });
        }
        await admin.from('subscriptions').update({
          cancel_at_period_end: true,
          early_bird_confirmation_due_at: subscription.status === 'expired' ? now : (subscription.current_period_end ?? subscription.early_bird_ends_at),
        }).eq('id', subscription.id);
        result.needsConfirmation += 1;
      } catch {
        result.errors += 1;
      }
    }
  }
  return result;
}


/** Send the one-click regular-price confirmation only when the discounted paid period reaches its end. */
export async function queueEarlyBirdConfirmationEmails(): Promise<number> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data: rows, error } = await admin.from('subscriptions').select('id,provider_id,plan_id,early_bird_confirmation_due_at')
    .eq('is_early_bird', true).eq('cancel_at_period_end', true)
    .not('early_bird_confirmation_due_at', 'is', null).lte('early_bird_confirmation_due_at', now)
    .is('early_bird_confirmation_email_sent_at', null).in('status', ['active', 'cancelled', 'expired']).limit(50);
  if (error) throw new Error('Could not load early-bird confirmation reminders.');
  let queued = 0;
  for (const row of rows ?? []) {
    const [{ data: profile }, { data: plan }] = await Promise.all([
      admin.from('profiles').select('email,full_name').eq('id', row.provider_id).maybeSingle(),
      admin.from('plans').select('name').eq('id', row.plan_id).maybeSingle(),
    ]);
    if (!profile?.email) continue;
    await queueEmail(profile.email, 'early_bird_conversion', {
      name: profile.full_name ?? 'there', plan_name: plan?.name ?? 'your plan', effective_at: row.early_bird_confirmation_due_at,
    }, `early_bird_conversion:${row.id}`);
    const { error: updateError } = await admin.from('subscriptions').update({ early_bird_confirmation_email_sent_at: now }).eq('id', row.id).is('early_bird_confirmation_email_sent_at', null);
    if (!updateError) queued += 1;
  }
  return queued;
}
