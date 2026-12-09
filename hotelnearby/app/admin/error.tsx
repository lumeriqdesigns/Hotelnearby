'use client';

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="mx-auto max-w-3xl px-4 py-16"><div className="rounded-2xl border border-rose-200 bg-white p-8"><p className="text-xs font-semibold uppercase tracking-wider text-rose-700">Admin workspace</p><h1 className="mt-2 text-2xl font-semibold text-ink">We could not load this admin page.</h1><p className="mt-2 text-sm text-slate-600">Your changes have not been confirmed. Try again, and check the server logs if the problem continues.</p>{error.digest&&<p className="mt-3 text-xs text-slate-500">Reference: {error.digest}</p>}<button onClick={reset} className="mt-5 rounded-xl bg-pine px-4 py-2.5 text-sm font-semibold text-white">Try again</button></div></main>;
}
