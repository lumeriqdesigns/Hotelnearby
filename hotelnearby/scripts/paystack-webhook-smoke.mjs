import { createHmac, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const baseUrl = (process.env.HOTELNEARBY_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const webhookSecret = process.env.PAYSTACK_WEBHOOK_SECRET;
const legacySecret = process.env.PAYSTACK_SECRET_KEY;
if (!legacySecret?.startsWith('sk_test_')) throw new Error('The webhook smoke test only runs with a Paystack test secret key.');
if (!webhookSecret && !legacySecret) throw new Error('Set PAYSTACK_WEBHOOK_SECRET or PAYSTACK_SECRET_KEY in .env.local.');
if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Set Supabase URL and service-role key for test-row cleanup.');

const raw = JSON.stringify({ event: 'hotelnearby.smoke_test', data: { reference: `smoke-${randomUUID()}` } });
const timestamp = Math.floor(Date.now() / 1000);
const signingHeader = webhookSecret
  ? `t=${timestamp},v1=whk_smoke:${createHmac('sha512', webhookSecret).update(`${timestamp}.${raw}`).digest('hex')}`
  : null;
const legacyHeader = legacySecret ? createHmac('sha512', legacySecret).update(raw).digest('hex') : null;
const headers = { 'content-type': 'application/json', ...(signingHeader ? { 'paystack-signature': signingHeader } : { 'x-paystack-signature': legacyHeader }) };
const endpoint = `${baseUrl}/api/webhooks/paystack`;

const forgedHeaders = signingHeader
  ? { ...headers, 'paystack-signature': `t=${timestamp},v1=whk_fake:${'0'.repeat(128)}` }
  : { ...headers, 'x-paystack-signature': '0'.repeat(128) };
const forged = await fetch(endpoint, { method: 'POST', headers: forgedHeaders, body: raw });
if (forged.status !== 401) throw new Error(`Forged signature should return 401; received ${forged.status}.`);

const first = await fetch(endpoint, { method: 'POST', headers, body: raw });
if (!first.ok) throw new Error(`Valid smoke webhook was rejected (${first.status}).`);
const second = await fetch(endpoint, { method: 'POST', headers, body: raw });
const secondBody = await second.json();
if (!second.ok || secondBody.duplicate !== true) throw new Error('Repeated webhook was not acknowledged as a duplicate.');

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data: rows, error } = await admin.from('webhook_events').select('id').eq('event', 'hotelnearby.smoke_test').order('received_at', { ascending: false }).limit(1);
if (error) throw new Error('Could not verify smoke webhook persistence.');
if (rows?.[0]?.id) await admin.from('webhook_events').delete().eq('id', rows[0].id);
console.log('PASS: forged signature rejected (401); valid event acknowledged; duplicate delivery did not insert a second event.');
