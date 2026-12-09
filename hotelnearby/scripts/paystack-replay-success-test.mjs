import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const secret = process.env.PAYSTACK_SECRET_KEY;
const webhookSecret = process.env.PAYSTACK_WEBHOOK_SECRET;
const baseUrl = (process.env.HOTELNEARBY_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const reference = process.env.PAYSTACK_TEST_SUCCESS_REFERENCE;
if (!secret?.startsWith('sk_test_') || !reference) throw new Error('Set a Paystack test secret and PAYSTACK_TEST_SUCCESS_REFERENCE from a completed test checkout.');
if (!webhookSecret) throw new Error('Set PAYSTACK_WEBHOOK_SECRET for the test integration.');
if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Set Supabase URL and service-role key.');
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

async function paystackVerify() {
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${secret}` } });
  const body = await response.json();
  if (!response.ok || !body.status || body.data?.status !== 'success') throw new Error('The supplied Paystack test reference is not a successful transaction.');
  return body.data;
}
function sign(raw) {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac('sha512', webhookSecret).update(`${timestamp}.`).update(raw).digest('hex');
  return { 'content-type': 'application/json', 'paystack-signature': `t=${timestamp},v1=whk_test:${signature}` };
}
async function postEvent(eventData) {
  const raw = JSON.stringify({ event: 'charge.success', data: eventData });
  const response = await fetch(`${baseUrl}/api/webhooks/paystack`, { method: 'POST', headers: sign(raw), body: raw });
  return { response, body: await response.json() };
}
async function waitForProcessed() {
  const key = `paystack:charge.success:${reference}`;
  for (let i = 0; i < 40; i += 1) {
    const { data } = await admin.from('webhook_events').select('status,error').eq('dedupe_key', key).maybeSingle();
    if (data?.status === 'processed') return;
    if (data?.status === 'failed') throw new Error(`Webhook reached failed state: ${data.error ?? 'unknown'}`);
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw new Error('Webhook did not finish processing within 60 seconds.');
}

const { data: attempt, error: attemptError } = await admin.from('payment_attempts').select('provider_id').eq('reference', reference).maybeSingle();
if (attemptError || !attempt) throw new Error('No local payment attempt exists for this reference.');
const transaction = await paystackVerify();
const first = await postEvent(transaction);
if (!first.response.ok) throw new Error(`First webhook request failed: ${first.response.status}`);
await waitForProcessed();
const { data: payment } = await admin.from('payments').select('id,status,amount_kobo,paystack_reference').eq('paystack_reference', reference).maybeSingle();
const { data: subscription } = await admin.from('subscriptions').select('id,status,plan_id,first_paid_at,current_period_start,current_period_end,paystack_subscription_code').eq('provider_id', attempt.provider_id).order('created_at', { ascending: false }).limit(1).maybeSingle();
if (payment?.status !== 'success' || subscription?.status !== 'active') throw new Error('A verified successful test transaction did not activate its subscription.');
if (process.env.PAYSTACK_TEST_TRIAL_SUBSCRIPTION_ID && subscription.id !== process.env.PAYSTACK_TEST_TRIAL_SUBSCRIPTION_ID) throw new Error('The trial subscription row was not converted in place.');

const beforeDuplicate = JSON.stringify({ payment, subscription });
const second = await postEvent(transaction);
if (!second.response.ok || second.body?.duplicate !== true) throw new Error('The second delivery was not acknowledged as a duplicate.');
const [{ data: paymentAfter }, { data: subscriptionAfter }] = await Promise.all([
  admin.from('payments').select('id,status,amount_kobo,paystack_reference').eq('paystack_reference', reference).maybeSingle(),
  admin.from('subscriptions').select('id,status,plan_id,first_paid_at,current_period_start,current_period_end,paystack_subscription_code').eq('provider_id', attempt.provider_id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
]);
const afterDuplicate = JSON.stringify({ payment: paymentAfter, subscription: subscriptionAfter });
if (beforeDuplicate !== afterDuplicate) throw new Error('Duplicate delivery changed the payment or subscription state.');
console.log('PASS: verified successful charge activated the plan; duplicate delivery returned 200 and changed no payment/subscription fields.');
