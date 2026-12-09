'use client';
import { useEffect, useState } from 'react';
import { Check, ChevronDown, LoaderCircle, Pencil, RefreshCw, Sparkles, X } from 'lucide-react';

type Props = { feature: string; content: string; onAccept?: (text: string) => void; label?: string; disabled?: boolean; className?: string };
export function AIAssist({ feature, content, onAccept, label = 'Write with AI', disabled = false, className = '' }: Props) {
 const [open, setOpen] = useState(false); const [suggestion, setSuggestion] = useState(''); const [editing, setEditing] = useState(false);
 const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [remaining, setRemaining] = useState<number | null>(null);
 useEffect(() => { let active = true; fetch('/api/ai/quota', { cache: 'no-store' }).then(r => r.json()).then(v => { if (active && v.ok) setRemaining(v.remaining); }).catch(() => undefined); return () => { active = false; }; }, []);
 async function generate() {
  if (!content.trim()) { setError('Add some details first.'); setOpen(true); return; }
  setOpen(true); setBusy(true); setError(''); setEditing(false);
  try {
   const response = await fetch(`/api/ai/${feature}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content }) });
   const data = await response.json();
   if (!response.ok || !data.ok) throw new Error(data.error || 'Could not generate a suggestion.');
   setSuggestion(data.text); const count = response.headers.get('x-ai-uses-remaining'); if (count != null) setRemaining(Number(count));
  } catch (cause) { setError(cause instanceof Error ? cause.message : 'Please try again.'); }
  finally { setBusy(false); }
 }
 return <div className={className}>
  <button type="button" disabled={disabled || busy} onClick={() => { if (open) setOpen(false); else void generate(); }} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-lagoon/25 bg-white px-3 py-1.5 text-xs font-semibold text-pine hover:bg-mist disabled:opacity-50"><Sparkles className="h-3.5 w-3.5" />{label}<ChevronDown className="h-3 w-3" /></button>
  {open && <div className="mt-3 rounded-xl border border-lagoon/20 bg-mist/55 p-3 sm:p-4">
   <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-pine">AI suggestion</p><div className="flex items-center gap-2"><span className="text-[11px] text-ink/65">{remaining == null ? 'Checking uses…' : `${remaining} uses left`}</span><button type="button" aria-label="Close AI panel" onClick={() => setOpen(false)} className="rounded-md p-1 text-ink/65 hover:bg-white"><X className="h-4 w-4" /></button></div></div>
   {busy ? <p className="mt-3 flex items-center gap-2 text-sm text-ink/65"><LoaderCircle className="h-4 w-4 animate-spin" />Preparing a suggestion…</p> : error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : suggestion && <>{editing ? <textarea aria-label="Edit AI suggestion" value={suggestion} onChange={e => setSuggestion(e.target.value)} rows={6} className="mt-3 w-full rounded-lg border border-pine/15 bg-white p-3 text-sm leading-6 text-ink" /> : <div className="mt-3 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg bg-white p-3 text-sm leading-6 text-ink">{suggestion}</div>}<div className="mt-3 flex flex-wrap gap-2">{onAccept && <button type="button" onClick={() => onAccept(suggestion)} className="inline-flex items-center gap-1.5 rounded-lg bg-pine px-3 py-2 text-xs font-semibold text-white"><Check className="h-3.5 w-3.5" />Accept</button>}<button type="button" onClick={() => setEditing(v => !v)} className="inline-flex items-center gap-1.5 rounded-lg border border-pine/15 bg-white px-3 py-2 text-xs font-semibold text-pine"><Pencil className="h-3.5 w-3.5" />{editing ? 'Done editing' : 'Edit'}</button><button type="button" onClick={() => void generate()} disabled={busy || remaining === 0} className="inline-flex items-center gap-1.5 rounded-lg border border-pine/15 bg-white px-3 py-2 text-xs font-semibold text-pine disabled:opacity-40"><RefreshCw className="h-3.5 w-3.5" />Regenerate</button><button type="button" onClick={() => { setSuggestion(''); setOpen(false); }} className="rounded-lg px-3 py-2 text-xs font-semibold text-ink/65">Discard</button></div></>}
  </div>}
 </div>;
}
