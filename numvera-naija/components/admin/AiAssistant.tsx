"use client";
import { useRef, useState } from "react";
import { tools } from "@/lib/tools";
import type { Faq } from "@/lib/blog-utils";
import type { SeoSuggestion, Tone } from "@/lib/ai-prompts";

export type SeoApply = Partial<{
  seo_title: string; meta_description: string; excerpt: string; short_answer: string;
  slug: string; focus_keyword: string; tags: string[]; faq: Faq[]; related_tools: string[];
}>;

type Props = {
  title: string;
  keyword: string;
  body: string;
  slugLocked: boolean;
  getSelection: () => { start: number; end: number; text: string } | null;
  onInsert: (text: string) => void;
  onAppend: (text: string) => void;
  onReplaceBody: (text: string) => void;
  onReplaceRange: (start: number, end: number, original: string, text: string) => boolean;
  onApplySeo: (fields: SeoApply) => void;
};

type TextMode = "outline" | "draft" | "section" | "continue" | "rewrite";
const REWRITES = [
  ["Simplify", "Simplify the language so a secondary-school leaver can follow it."],
  ["Shorten", "Make it about half as long without losing any fact."],
  ["Expand", "Expand with a clearer explanation and one practical Nigerian example. Do not add new figures."],
  ["Fix grammar", "Fix grammar, spelling and punctuation only. Keep the wording otherwise."],
  ["More formal", "Make the tone more formal and professional."],
  ["Friendlier", "Make the tone warmer and friendlier."],
] as const;

export default function AiAssistant(p: Props) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"draft" | "improve" | "seo">("draft");
  const [notes, setNotes] = useState("");
  const [tone, setTone] = useState<Tone>("simple");
  const [words, setWords] = useState(1000);
  const [instruction, setInstruction] = useState("");
  const [sectionAsk, setSectionAsk] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ mode: TextMode; text: string; range?: { start: number; end: number; original: string } } | null>(null);
  const [seo, setSeo] = useState<SeoSuggestion | null>(null);
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const abort = useRef<AbortController | null>(null);

  async function call(payload: Record<string, unknown>, signal: AbortSignal) {
    const res = await fetch("/api/admin/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: p.title, keyword: p.keyword, notes, tone, ...payload }),
      signal,
    });
    if (!res.ok) {
      let msg = "The AI request failed. Try again.";
      try { const j = await res.json(); if (j?.error) msg = j.error; } catch { /* keep default */ }
      throw new Error(msg);
    }
    return res;
  }

  async function runText(mode: TextMode, extra: Record<string, unknown> = {}, range?: { start: number; end: number; original: string }) {
    setError(""); setSeo(null);
    setResult({ mode, text: "", range });
    setRunning(true);
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const res = await call({ action: mode, body: p.body, words, ...extra }, ctrl.signal);
      const reader = res.body!.getReader();
      const dec = new TextDecoder();
      let acc = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setResult({ mode, text: acc, range });
      }
      if (!acc.trim()) throw new Error("The assistant returned nothing. Try again, or shorten the request.");
    } catch (e: any) {
      if (e?.name !== "AbortError") { setError(e?.message ?? "The AI request failed."); setResult((r) => (r && !r.text ? null : r)); }
    } finally {
      setRunning(false);
      abort.current = null;
    }
  }

  async function runSeo() {
    setError(""); setResult(null);
    setRunning(true);
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const res = await call({ action: "seo", body: p.body }, ctrl.signal);
      const { data } = (await res.json()) as { data: SeoSuggestion };
      setSeo(data);
      setPicked({
        seo_title: !!data.seo_title, meta_description: !!data.meta_description, excerpt: !!data.excerpt,
        short_answer: !!data.short_answer, slug: !!data.slug && !p.slugLocked, focus_keyword: !!data.focus_keyword,
        tags: data.tags.length > 0, faq: data.faq.length > 0, related_tools: data.related_tools.length > 0,
      });
    } catch (e: any) {
      if (e?.name !== "AbortError") setError(e?.message ?? "The AI request failed.");
    } finally {
      setRunning(false);
      abort.current = null;
    }
  }

  function improve(instr: string) {
    const sel = p.getSelection();
    if (!sel) return setError("Switch to the Write view and select the text you want to change.");
    if (!sel.text.trim()) return setError("Select some text in the editor first, then choose an option.");
    runText("rewrite", { selection: sel.text, instruction: instr }, { start: sel.start, end: sel.end, original: sel.text });
  }

  function applySeo() {
    if (!seo) return;
    const out: SeoApply = {};
    (Object.keys(picked) as (keyof SeoSuggestion)[]).forEach((k) => {
      if (picked[k]) (out as any)[k] = seo[k];
    });
    p.onApplySeo(out);
    setSeo(null);
  }

  const toolName = (slug: string) => tools.find((t) => t.slug === slug)?.name ?? slug;
  const seoRows: { key: keyof SeoSuggestion; label: string; value: string }[] = seo
    ? ([
        { key: "seo_title" as keyof SeoSuggestion, label: "SEO title", value: seo.seo_title },
        { key: "meta_description", label: "Meta description", value: seo.meta_description },
        { key: "excerpt", label: "Excerpt", value: seo.excerpt },
        { key: "short_answer", label: "Short answer", value: seo.short_answer },
        { key: "slug", label: p.slugLocked ? "Slug (post is live, so off by default)" : "Slug", value: seo.slug },
        { key: "focus_keyword", label: "Focus keyword", value: seo.focus_keyword },
        { key: "tags", label: "Tags", value: seo.tags.join(", ") },
        { key: "faq", label: `FAQ (${seo.faq.length} questions)`, value: seo.faq.map((f) => `Q: ${f.q}\nA: ${f.a}`).join("\n\n") },
        { key: "related_tools", label: "Related tools", value: seo.related_tools.map(toolName).join(", ") },
      ] as { key: keyof SeoSuggestion; label: string; value: string }[]).filter((r) => r.value)
    : [];

  return (
    <div className="card p-5">
      <button type="button" className="flex w-full items-center justify-between text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>
          <span className="font-extrabold">AI assistant</span>
          <span className="ml-2 text-xs muted">Outline, draft, rewrite and SEO fields</span>
        </span>
        <span className="text-sm font-bold text-brand-600">{open ? "Hide" : "Open"}</span>
      </button>

      {open && (
        <div className="mt-4 space-y-4">
          <p className="rounded-xl bg-gold-50 p-3 text-xs font-bold text-gold-600 dark:bg-[#2a2410]">
            The assistant can be wrong. Paste verified facts under Source notes, and check every figure, date and cut-off before publishing. Anything it was unsure of is marked [VERIFY: …], and a post with those markers cannot be published.
          </p>

          <div className="flex gap-1" role="tablist">
            {([["draft", "Plan and draft"], ["improve", "Improve"], ["seo", "SEO fields"]] as const).map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${tab === k ? "bg-brand-600 text-white" : "hover:bg-brand-50 dark:hover:bg-[#1a2a20]"}`}>{label}</button>
            ))}
          </div>

          {(tab === "draft" || tab === "improve") && (
            <div>
              <label className="label" htmlFor="ai-notes">Source notes (optional but recommended)</label>
              <textarea id="ai-notes" rows={4} className="field" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={"Paste verified facts the article may use, e.g. official cut-off, dates, tax bands, with where you got them."} />
            </div>
          )}

          {tab === "draft" && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="ai-tone">Tone</label>
                  <select id="ai-tone" className="field" value={tone} onChange={(e) => setTone(e.target.value as Tone)}>
                    <option value="simple">Simple and clear</option>
                    <option value="friendly">Friendly</option>
                    <option value="formal">Formal</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="ai-words">Draft length</label>
                  <select id="ai-words" className="field" value={words} onChange={(e) => setWords(Number(e.target.value))}>
                    <option value={600}>About 600 words</option>
                    <option value={1000}>About 1,000 words</option>
                    <option value={1500}>About 1,500 words</option>
                    <option value={2000}>About 2,000 words</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-secondary text-sm" disabled={running} onClick={() => runText("outline")}>Create outline</button>
                <button type="button" className="btn btn-primary text-sm" disabled={running} onClick={() => runText("draft")}>
                  {p.body.trim() ? "Write draft from my outline" : "Write full draft"}
                </button>
              </div>
              <p className="text-xs muted">Uses your title and focus keyword. If the body already holds an outline, the draft follows it.</p>
            </div>
          )}

          {tab === "improve" && (
            <div className="space-y-4">
              <div>
                <p className="label">Change the selected text</p>
                <div className="flex flex-wrap gap-2">
                  {REWRITES.map(([label, instr]) => (
                    <button key={label} type="button" disabled={running} className="rounded-lg border border-[#dde6e0] px-3 py-1.5 text-sm font-bold hover:bg-brand-50 dark:border-[#2a3d32] dark:hover:bg-[#1a2a20]" onClick={() => improve(instr)}>{label}</button>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <input aria-label="Custom instruction" className="field !py-2" value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="Or say what to change, e.g. add a short example about Lagos students" />
                  <button type="button" className="btn btn-secondary text-sm" disabled={running || !instruction.trim()} onClick={() => improve(instruction)}>Apply</button>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="ai-section">Write a new section</label>
                <div className="flex gap-2">
                  <input id="ai-section" className="field !py-2" value={sectionAsk} onChange={(e) => setSectionAsk(e.target.value)} placeholder="e.g. How Post-UTME screening differs from UTME" />
                  <button type="button" className="btn btn-secondary text-sm" disabled={running || !sectionAsk.trim()} onClick={() => runText("section", { instruction: sectionAsk })}>Write</button>
                </div>
              </div>
              <button type="button" className="btn btn-secondary text-sm" disabled={running} onClick={() => runText("continue")}>Continue writing from the end</button>
            </div>
          )}

          {tab === "seo" && (
            <div className="space-y-3">
              <p className="text-sm muted">Reads your article and suggests the title, description, short answer, tags, FAQ and related tools. Nothing changes until you apply it.</p>
              <button type="button" className="btn btn-primary text-sm" disabled={running} onClick={runSeo}>{running ? "Reading your article…" : "Generate SEO fields"}</button>
            </div>
          )}

          {error && <p role="alert" className="text-sm font-bold text-red-600">{error}</p>}

          {running && (
            <button type="button" className="text-sm font-bold text-red-600" onClick={() => abort.current?.abort()}>Stop</button>
          )}

          {result && (
            <div className="rounded-xl border border-brand-200 p-4 dark:border-[#2a3d32]">
              <p className="text-xs font-bold text-brand-600">{running ? "Writing…" : "Result. Review before using."}</p>
              <pre className="mt-2 max-h-96 overflow-y-auto whitespace-pre-wrap break-words font-sans text-sm leading-6">{result.text}</pre>
              {!running && result.text && (
                <div className="mt-3 flex flex-wrap gap-2 text-sm">
                  {result.mode === "rewrite" ? (
                    <button type="button" className="btn btn-primary text-sm" onClick={() => {
                      const r = result.range!;
                      if (p.onReplaceRange(r.start, r.end, r.original, result.text)) setResult(null);
                      else setError("The original text has changed. Copy the result and paste it where you want it.");
                    }}>Replace selection</button>
                  ) : (
                    <>
                      <button type="button" className="btn btn-primary text-sm" onClick={() => { p.onInsert(result.text); setResult(null); }}>Insert at cursor</button>
                      <button type="button" className="btn btn-secondary text-sm" onClick={() => { p.onAppend(result.text); setResult(null); }}>Add to end</button>
                      <button type="button" className="btn btn-secondary text-sm" onClick={() => {
                        if (!p.body.trim() || window.confirm("Replace the whole post body with this result?")) { p.onReplaceBody(result.text); setResult(null); }
                      }}>{p.body.trim() ? "Replace whole body" : "Use as body"}</button>
                    </>
                  )}
                  <button type="button" className="btn btn-secondary text-sm" onClick={() => navigator.clipboard.writeText(result.text)}>Copy</button>
                  <button type="button" className="px-2 font-bold text-red-600" onClick={() => setResult(null)}>Discard</button>
                </div>
              )}
            </div>
          )}

          {seo && (
            <div className="rounded-xl border border-brand-200 p-4 dark:border-[#2a3d32]">
              <p className="text-xs font-bold text-brand-600">Tick what you want to apply.</p>
              <ul className="mt-3 space-y-3">
                {seoRows.map((r) => (
                  <li key={r.key}>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" className="mt-1" checked={!!picked[r.key]} onChange={(e) => setPicked({ ...picked, [r.key]: e.target.checked })} />
                      <span>
                        <span className="block font-bold">{r.label}</span>
                        <span className="block whitespace-pre-wrap muted">{r.value}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex gap-2">
                <button type="button" className="btn btn-primary text-sm" onClick={applySeo}>Apply selected</button>
                <button type="button" className="btn btn-secondary text-sm" onClick={() => setSeo(null)}>Discard</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
