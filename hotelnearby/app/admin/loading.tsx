export default function AdminLoading() {
  return <main className="mx-auto max-w-7xl px-4 py-8"><div className="h-8 w-52 animate-pulse rounded-lg bg-slate-200"/><div className="mt-3 h-4 w-80 max-w-full animate-pulse rounded bg-slate-100"/><div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({length:8},(_,i)=><div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"/>)}</div><div className="mt-6 h-80 animate-pulse rounded-2xl border border-slate-200 bg-white"/></main>;
}
