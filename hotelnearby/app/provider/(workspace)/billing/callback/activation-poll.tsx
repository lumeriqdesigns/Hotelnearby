'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, LoaderCircle, RefreshCw } from 'lucide-react';

type State = { status: string | null; plan_name: string | null; current_period_end: string | null };
export function ActivationPoll({ expectedPlanSlug }: { expectedPlanSlug: string }) {
  const [state, setState] = useState<State | null>(null);
  const [finished, setFinished] = useState(false);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    const poll = async () => {
      try {
        const response = await fetch('/api/provider/billing/status', { cache: 'no-store' });
        const body = await response.json() as { ok?: boolean; subscription?: State & { plan_slug?: string } | null };
        if (!alive || !body.ok) return;
        const current = body.subscription ?? null;
        if (current) setState(current);
        if (current?.status === 'active' && current.plan_slug === expectedPlanSlug) {
          setFinished(true);
          if (timer) clearInterval(timer);
        }
      } catch { /* retry while the webhook worker catches up */ }
    };
    void poll();
    timer = setInterval(() => { setSeconds((value) => value + 2); void poll(); }, 2000);
    return () => { alive = false; if (timer) clearInterval(timer); };
  }, [expectedPlanSlug]);
  return <div className="rounded-3xl border border-lagoon/20 bg-white p-6 text-center sm:p-8" aria-live="polite">
    {finished ? <CheckCircle2 className="mx-auto h-10 w-10 text-lagoon" /> : <LoaderCircle className="mx-auto h-10 w-10 animate-spin text-lagoon" />}
    <h2 className="mt-4 font-display text-xl font-semibold text-ink">{finished ? 'Your plan is active' : 'Payment received, activating your plan'}</h2>
    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink/65">{finished ? `${state?.plan_name ?? 'Your plan'} is now active. You can continue to your dashboard.` : 'Paystack has confirmed the transaction. We are waiting for the signed subscription webhook to update your account. This page checks automatically.'}</p>
    {state?.status && <p className="mt-3 text-xs text-ink/65">Current subscription status: {state.status}. {seconds > 30 ? 'This is taking longer than usual.' : ''}</p>}
    {finished ? <Link href="/provider" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-pine px-5 py-3 text-sm font-semibold text-white">Go to dashboard</Link> : <p className="mt-5 inline-flex items-center gap-2 text-xs text-ink/65"><RefreshCw className="h-3 w-3"/> Checking securely in the background</p>}
  </div>;
}
