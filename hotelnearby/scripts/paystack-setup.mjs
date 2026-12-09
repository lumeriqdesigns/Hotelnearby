const secret = process.env.PAYSTACK_SECRET_KEY;
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
const mode = process.env.PAYSTACK_MODE;
const liveConfirmed = process.argv.includes('--confirm-live');
if (!['test', 'live'].includes(mode ?? '')) {
  throw new Error('Set PAYSTACK_MODE explicitly to test or live; refusing ambiguous plan setup.');
}
if (mode === 'test' && !secret?.startsWith('sk_test_')) {
  throw new Error('PAYSTACK_MODE=test requires a Paystack sk_test_ secret key.');
}
if (mode === 'live') {
  if (!secret?.startsWith('sk_live_')) throw new Error('PAYSTACK_MODE=live requires a Paystack sk_live_ secret key.');
  if (!liveConfirmed) throw new Error('Live plan creation requires the explicit --confirm-live flag.');
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl || new URL(siteUrl).protocol !== 'https:') throw new Error('Live Paystack setup requires an HTTPS NEXT_PUBLIC_SITE_URL.');
  const productionRef = process.env.SUPABASE_PRODUCTION_PROJECT_REF;
  const apiRef = supabaseUrl ? new URL(supabaseUrl).hostname.split('.')[0] : '';
  if (!productionRef || apiRef !== productionRef) throw new Error('Live Paystack setup must target the declared production Supabase project.');
} else if (liveConfirmed) {
  throw new Error('Do not use --confirm-live with PAYSTACK_MODE=test.');
}
if (!secret || !supabaseUrl || !serviceRole) {
  throw new Error('Set PAYSTACK_SECRET_KEY, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your local environment.');
}
const { createClient } = await import('@supabase/supabase-js');
const supabase = createClient(supabaseUrl, serviceRole, { auth: { persistSession: false, autoRefreshToken: false } });

async function paystackEnvelope(path, init = {}) {
  const response = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  const body = await response.json();
  if (!response.ok || !body.status) throw new Error(body.message || `Paystack API failed (${response.status}).`);
  return body;
}

async function paystack(path, init = {}) {
  const body = await paystackEnvelope(path, init);
  return body.data;
}

async function listPlans() {
  const plans = [];
  let page = 1;
  let pageCount = 1;
  do {
    const result = await paystackEnvelope(`/plan?perPage=100&page=${page}`);
    plans.push(...(result.data ?? []));
    pageCount = Number(result.meta?.pageCount ?? 1);
    page += 1;
  } while (page <= pageCount && page <= 20);
  return plans;
}

async function ensurePlan(allPlans, plan, rateType, amount) {
  const name = `Hotelnearby ${plan.name} ${rateType === 'regular' ? 'Regular' : 'Early Bird'} - ${amount} NGN Monthly`;
  let match = allPlans.find((item) => item.name === name && Number(item.amount) === amount && item.interval === 'monthly' && (item.currency ?? 'NGN') === 'NGN');
  if (!match) {
    match = await paystack('/plan', {
      method: 'POST',
      body: JSON.stringify({ name, amount, interval: 'monthly', currency: 'NGN', send_invoices: false, send_sms: false }),
    });
    allPlans.push(match);
    console.log(`Created ${plan.slug} ${rateType} plan.`);
  } else {
    console.log(`Reusing ${plan.slug} ${rateType} plan.`);
  }
  if (!match.plan_code) throw new Error(`Paystack did not return a plan code for ${name}.`);
  return match.plan_code;
}

const { data: plans, error } = await supabase.from('plans')
  .select('id,slug,name,regular_price_kobo,early_bird_price_kobo,paystack_plan_code,paystack_early_bird_plan_code')
  .eq('is_active', true).order('sort_order');
if (error) throw new Error(`Could not read Hotelnearby plans: ${error.message}`);
if (!plans?.length) throw new Error('No active plans found. Apply the Hotelnearby migrations first.');
const allPlans = await listPlans();
for (const plan of plans) {
  const regularCode = await ensurePlan(allPlans, plan, 'regular', Number(plan.regular_price_kobo));
  const earlyCode = await ensurePlan(allPlans, plan, 'early_bird', Number(plan.early_bird_price_kobo));
  const { error: updateError } = await supabase.from('plans').update({
    paystack_plan_code: regularCode,
    paystack_early_bird_plan_code: earlyCode,
  }).eq('id', plan.id);
  if (updateError) throw new Error(`Could not save Paystack codes for ${plan.slug}: ${updateError.message}`);
  console.log(`${plan.slug}: regular=${regularCode}; early-bird=${earlyCode}`);
}
console.log('Paystack plan setup complete. Re-running this script reuses matching plan names and amounts.');
