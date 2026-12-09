import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const secret = process.env.PAYSTACK_SECRET_KEY;
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
const providerId = process.env.PAYSTACK_TEST_PROVIDER_ID;
if (!secret || !supabaseUrl || !serviceRole || !providerId) {
  throw new Error('Set PAYSTACK_SECRET_KEY, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and PAYSTACK_TEST_PROVIDER_ID. Use a disposable test provider.');
}
if (!secret.startsWith('sk_test_')) throw new Error('This mismatch test only runs with a Paystack test secret key.');
const targetSlug = process.env.PAYSTACK_TEST_TARGET_PLAN_SLUG || 'listed';
const wrongSlug = process.env.PAYSTACK_TEST_WRONG_PLAN_SLUG || 'featured';
const supabase = createClient(supabaseUrl, serviceRole, { auth: { persistSession: false } });
const [{ data: profile, error: profileError }, { data: plans, error: plansError }] = await Promise.all([
  supabase.from('profiles').select('email,role,status,terms_accepted_at').eq('id', providerId).maybeSingle(),
  supabase.from('plans').select('*').in('slug', [targetSlug, wrongSlug]),
]);
if (profileError || plansError || !profile?.email || profile.role !== 'provider' || profile.status !== 'active' || !profile.terms_accepted_at) throw new Error('The selected test provider is unavailable or has not accepted terms.');
const target = plans?.find((plan) => plan.slug === targetSlug);
const wrong = plans?.find((plan) => plan.slug === wrongSlug);
if (!target?.paystack_plan_code || !wrong?.paystack_plan_code || target.id === wrong.id) throw new Error('Both target and wrong Paystack plan codes must be configured.');
const reference = `hn-mismatch-${randomUUID().replaceAll('-', '')}`;
const { error: attemptError } = await supabase.from('payment_attempts').insert({
  reference, provider_id: providerId, plan_id: target.id, plan_code: target.paystack_plan_code,
  expected_amount_kobo: target.regular_price_kobo, is_early_bird: false, status: 'pending',
});
if (attemptError) throw new Error(`Could not create mismatch test attempt: ${attemptError.message}`);
const response = await fetch('https://api.paystack.co/transaction/initialize', {
  method: 'POST',
  headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: profile.email,
    amount: String(wrong.regular_price_kobo),
    currency: 'NGN',
    plan: wrong.paystack_plan_code,
    reference,
    callback_url: `${(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')}/provider/billing/callback`,
    metadata: JSON.stringify({ provider_id: providerId, plan_slug: target.slug, is_early_bird: false }),
  }),
});
const result = await response.json();
if (!response.ok || !result.status || !result.data?.authorization_url) {
  await supabase.from('payment_attempts').delete().eq('reference', reference);
  throw new Error(result.message || 'Paystack could not initialize the mismatch test transaction.');
}
console.log(JSON.stringify({ reference, selectedPlan: target.slug, actualPaystackPlan: wrong.slug, expectedAmountKobo: target.regular_price_kobo, actualAmountKobo: wrong.regular_price_kobo, checkoutUrl: result.data.authorization_url }, null, 2));
console.log('Complete this checkout with a Paystack test card. The signed charge.success webhook should record a flagged payment and must not activate the selected plan.');
