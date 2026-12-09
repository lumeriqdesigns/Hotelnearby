'use server';

import 'server-only';

import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { paystackRequest } from '@/lib/paystack/client';
import { scheduleProviderPlanChange } from '@/lib/billing/transitions';
import { rateLimit } from '@/lib/rate-limit';
import { publicEnv } from '@/lib/env';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';

const planSlugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);
function billingRedirect(message: string): never {
  redirect(`/provider/billing?error=${encodeURIComponent(message)}`);
}

async function requireProvider() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const [{ data: profile }, { data: provider }] = await Promise.all([
    supabase.from('profiles').select('id,email,role,status,terms_accepted_at').eq('id', user.id).maybeSingle(),
    supabase.from('providers').select('id').eq('id', user.id).maybeSingle(),
  ]);
  if (!profile || profile.role !== 'provider' || profile.status !== 'active') redirect('/login');
  if (!provider) redirect('/provider/onboarding');
  if (!profile.terms_accepted_at) billingRedirect('Accept the current Terms and Privacy Policy before making a payment.');
  return { user, profile };
}

type InitializeResponse = { authorization_url: string; access_code: string; reference: string };

async function initialisePlanPayment(planSlug: string, forceRegular: boolean): Promise<never> {
  const { user, profile } = await requireProvider();
  const parsed = planSlugSchema.safeParse(planSlug);
  if (!parsed.success) billingRedirect('Choose a valid plan.');
  if (!(await rateLimit('paystack_checkout', `user:${user.id}`, RATE_LIMIT_POLICY.paystackCheckout.windowSeconds, RATE_LIMIT_POLICY.paystackCheckout.max))) billingRedirect('Too many checkout attempts. Please wait a minute and try again.');
  const admin = createAdminClient();
  const [{ data: plan }, { data: subscription }, { data: offerOpen }] = await Promise.all([
    admin.from('plans').select('*').eq('slug', parsed.data).eq('is_active', true).maybeSingle(),
    admin.from('subscriptions').select('*').eq('provider_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    admin.rpc('early_bird_available'),
  ]);
  if (!plan) billingRedirect('That plan is not available.');
  if (subscription?.status === 'active' && !subscription.cancel_at_period_end) {
    billingRedirect('You already have an active paid plan. Use the plan-change controls below to change it at renewal.');
  }
  const earlyBirdEnds = subscription?.early_bird_ends_at ? Date.parse(subscription.early_bird_ends_at) : Number.POSITIVE_INFINITY;
  const existingEarlyBird = Boolean(subscription?.is_early_bird && earlyBirdEnds > Date.now());
  const isEarlyBird = !forceRegular && (Boolean(offerOpen) || existingEarlyBird);
  const planCode = isEarlyBird ? plan.paystack_early_bird_plan_code : plan.paystack_plan_code;
  const amount = isEarlyBird ? plan.early_bird_price_kobo : plan.regular_price_kobo;
  if (!planCode) billingRedirect('This plan is not connected to Paystack yet. Please contact the Hotelnearby team.');

  const reference = `hn-${randomUUID().replaceAll('-', '')}`;
  const { error: attemptError } = await admin.from('payment_attempts').insert({
    reference,
    provider_id: user.id,
    plan_id: plan.id,
    plan_code: planCode,
    expected_amount_kobo: amount,
    is_early_bird: isEarlyBird,
    status: 'pending',
  });
  if (attemptError) billingRedirect('We could not start checkout. Please try again.');

  try {
    const initialized = await paystackRequest<InitializeResponse>('/transaction/initialize', {
      method: 'POST',
      body: JSON.stringify({
        email: profile.email,
        amount: String(amount),
        currency: 'NGN',
        plan: planCode,
        reference,
        callback_url: `${publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '')}/provider/billing/callback`,
        metadata: JSON.stringify({ provider_id: user.id, plan_slug: plan.slug, is_early_bird: isEarlyBird }),
      }),
    });
    const checkoutUrl = new URL(initialized.authorization_url);
    if (checkoutUrl.protocol !== 'https:' || !(checkoutUrl.hostname === 'paystack.com' || checkoutUrl.hostname.endsWith('.paystack.com'))) throw new Error('Invalid checkout URL returned by Paystack.');
    redirect(initialized.authorization_url);
  } catch (error) {
    await admin.from('payment_attempts').update({ status: 'failed', completed_at: new Date().toISOString() }).eq('reference', reference);
    if (error && typeof error === 'object' && 'digest' in error) throw error;
    billingRedirect('Paystack checkout could not be started. Please try again shortly.');
  }
}


export async function initialisePayment(planSlug: string, _formData: FormData): Promise<never> {
  return initialisePlanPayment(planSlug, false);
}

export async function initialiseRegularPayment(planSlug: string, _formData: FormData): Promise<never> {
  return initialisePlanPayment(planSlug, true);
}

export async function cancelSubscription(): Promise<never> {
  const { user } = await requireProvider();
  const admin = createAdminClient();
  const { data: subscription } = await admin.from('subscriptions').select('*').eq('provider_id', user.id).eq('status', 'active').maybeSingle();
  if (!subscription?.paystack_subscription_code) billingRedirect('There is no active Paystack subscription to cancel.');
  const { data: secret } = await admin.from('subscription_secrets').select('email_token').eq('subscription_id', subscription.id).maybeSingle();
  if (!secret?.email_token) billingRedirect('The subscription cancellation token is unavailable. Contact support.');
  try {
    await paystackRequest('/subscription/disable', { method: 'POST', body: JSON.stringify({ code: subscription.paystack_subscription_code, token: secret.email_token }) });
    await admin.from('subscriptions').update({ cancel_at_period_end: true }).eq('id', subscription.id);
    redirect('/provider/billing?notice=cancel-scheduled');
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error) throw error;
    billingRedirect('Paystack could not schedule cancellation. Please try again.');
  }
}

export async function reactivateSubscription(): Promise<never> {
  const { user } = await requireProvider();
  const admin = createAdminClient();
  const { data: subscription } = await admin.from('subscriptions').select('*').eq('provider_id', user.id).eq('status', 'active').eq('cancel_at_period_end', true).maybeSingle();
  if (subscription?.is_early_bird && subscription.early_bird_ends_at && Date.parse(subscription.early_bird_ends_at) <= Date.now()) billingRedirect('Your early-bird price has ended. Confirm the regular monthly price to continue.');
  if (!subscription?.paystack_subscription_code || !subscription.current_period_end || Date.parse(subscription.current_period_end) <= Date.now()) {
    billingRedirect('This subscription can no longer be reactivated. Choose a plan to continue.');
  }
  const { data: secret } = await admin.from('subscription_secrets').select('email_token').eq('subscription_id', subscription.id).maybeSingle();
  if (!secret?.email_token) billingRedirect('The subscription reactivation token is unavailable. Contact support.');
  try {
    await paystackRequest('/subscription/enable', { method: 'POST', body: JSON.stringify({ code: subscription.paystack_subscription_code, token: secret.email_token }) });
    await admin.from('subscriptions').update({ cancel_at_period_end: false }).eq('id', subscription.id);
    redirect('/provider/billing?notice=reactivated');
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error) throw error;
    billingRedirect('Paystack could not reactivate the subscription. Please try again.');
  }
}

export async function changePlan(formData: FormData): Promise<never> {
  const { user } = await requireProvider();
  const parsed = planSlugSchema.safeParse(formData.get('plan_slug'));
  if (!parsed.success) billingRedirect('Choose a valid plan.');
  try {
    await scheduleProviderPlanChange(user.id, parsed.data);
    redirect('/provider/billing?notice=plan-change-scheduled');
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error) throw error;
    billingRedirect(error instanceof Error ? error.message : 'Could not schedule the plan change.');
  }
}
