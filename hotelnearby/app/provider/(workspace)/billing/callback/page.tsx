import 'server-only';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { verifyTransaction } from '@/lib/paystack/client';
import { ActivationPoll } from './activation-poll';

export default async function BillingCallbackPage({ searchParams }: { searchParams: Promise<{ reference?: string; trxref?: string }> }) {
  const params = await searchParams;
  const reference = params.reference ?? params.trxref ?? '';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  if (!/^[A-Za-z0-9.=-]{1,100}$/.test(reference)) return <CallbackError message="The payment reference is missing or invalid." />;
  const admin = createAdminClient();
  const { data: attempt } = await admin.from('payment_attempts').select('provider_id,plan_id,expected_amount_kobo,plan_code,is_early_bird').eq('reference', reference).maybeSingle();
  if (!attempt || attempt.provider_id !== user.id) return <CallbackError message="We could not match this payment to your provider account." />;
  const { data: plan } = await admin.from('plans').select('slug').eq('id', attempt.plan_id).maybeSingle();
  if (!plan) return <CallbackError message="The selected plan could not be found." />;
  try {
    const transaction = await verifyTransaction(reference);
    if (transaction.status !== 'success') return <CallbackError message="Paystack has not marked this transaction as successful. You can return to billing and try again." />;
    if (transaction.amount !== attempt.expected_amount_kobo || transaction.currency !== 'NGN') return <CallbackError message="The payment is being reviewed because its amount does not match the selected plan. Your plan has not been activated." />;
    const planCode = typeof transaction.plan === 'string' ? transaction.plan : transaction.plan && typeof transaction.plan === 'object' ? transaction.plan.plan_code : undefined;
    if (planCode && planCode !== attempt.plan_code) return <CallbackError message="The payment is being reviewed because the Paystack plan does not match your checkout." />;
  } catch {
    return <CallbackError message="We could not verify the payment with Paystack yet. Please return to billing and check again shortly." />;
  }
  return <div className="mx-auto max-w-2xl space-y-5 py-8"><div><p className="text-sm font-medium text-lagoon">Secure payment confirmation</p><h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink">Thank you</h1><p className="mt-2 text-sm text-ink/65">Reference: <span className="font-mono">{reference}</span></p></div><ActivationPoll expectedPlanSlug={plan.slug} /><p className="text-center text-xs text-ink/65">Your access is activated only after Hotelnearby receives and processes Paystack’s signed webhook. <Link href="/provider/billing" className="font-semibold text-lagoon">Return to billing</Link>.</p></div>;
}

function CallbackError({ message }: { message: string }) {
  return <div className="mx-auto max-w-xl rounded-3xl border border-amber-200 bg-white p-7 text-center"><AlertCircle className="mx-auto h-9 w-9 text-amber-600"/><h1 className="mt-4 font-display text-2xl font-semibold text-ink">Payment not confirmed yet</h1><p className="mt-2 text-sm leading-6 text-ink/65">{message}</p><Link href="/provider/billing" className="mt-5 inline-flex rounded-xl bg-pine px-5 py-3 text-sm font-semibold text-white">Return to billing</Link></div>;
}
