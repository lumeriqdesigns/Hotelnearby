import { createHmac, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const secret = process.env.PAYSTACK_SECRET_KEY;
const webhookSecret = process.env.PAYSTACK_WEBHOOK_SECRET;
const baseUrl = (process.env.HOTELNEARBY_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const subscriptionCode = process.env.PAYSTACK_TEST_FAILED_SUBSCRIPTION_CODE;
if (!secret?.startsWith('sk_test_') || !webhookSecret || !subscriptionCode) throw new Error('Set Paystack test keys, PAYSTACK_WEBHOOK_SECRET and PAYSTACK_TEST_FAILED_SUBSCRIPTION_CODE.');
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const invoiceCode = `inv-test-${randomUUID()}`;
const amount = Number(process.env.PAYSTACK_TEST_FAILED_AMOUNT_KOBO || 500000);
const raw = JSON.stringify({ event: 'invoice.payment_failed', data: { invoice_code: invoiceCode, amount, currency: 'NGN', subscription: { subscription_code: subscriptionCode } } });
const timestamp = Math.floor(Date.now() / 1000);
const signature = createHmac('sha512', webhookSecret).update(`${timestamp}.`).update(raw).digest('hex');
const response = await fetch(`${baseUrl}/api/webhooks/paystack`, { method: 'POST', headers: { 'content-type': 'application/json', 'paystack-signature': `t=${timestamp},v1=whk_test:${signature}` }, body: raw });
if (!response.ok) throw new Error(`Webhook returned ${response.status}.`);
const key = `paystack:invoice.payment_failed:${invoiceCode}`;
for (let i = 0; i < 40; i += 1) {
  const { data: event } = await admin.from('webhook_events').select('status,error').eq('dedupe_key', key).maybeSingle();
  if (event?.status === 'failed') throw new Error(`Webhook processing failed: ${event.error ?? 'unknown'}`);
  if (event?.status === 'processed') break;
  if (i === 39) throw new Error('Webhook did not finish processing within 60 seconds.');
  await new Promise((resolve) => setTimeout(resolve, 1500));
}
const [{ data: subscription }, { data: payment }, { data: email }] = await Promise.all([
  admin.from('subscriptions').select('status').eq('paystack_subscription_code', subscriptionCode).maybeSingle(),
  admin.from('payments').select('status,paystack_reference').eq('paystack_reference', invoiceCode).maybeSingle(),
  admin.from('email_outbox').select('id').eq('dedupe_key', `payment_failed:${invoiceCode}`).maybeSingle(),
]);
if (subscription?.status !== 'past_due' || payment?.status !== 'failed' || !email) throw new Error('Failed invoice did not mark the subscription past_due, create a failed payment row and queue the payment_failed email.');
console.log('PASS: invoice.payment_failed marked the test subscription past_due, recorded the failed invoice and queued the payment-failed email.');
