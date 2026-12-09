"use client";
import { useMemo } from "react";
import { runSeoChecks, scoreChecks, scoreLabel, type Check, type SeoCheckInput } from "@/lib/seo-check";

const ICON = { pass: "✓", warn: "!", fail: "✕" } as const;
const WORD = { pass: "Passed", warn: "Could be better", fail: "Needs fixing" } as const;
const COLOR = { pass: "text-brand-600", warn: "text-gold-600", fail: "text-red-600" } as const;

function Group({ title, checks }: { title: string; checks: Check[] }) {
  const open = checks.filter((c) => c.status !== "pass");
  const done = checks.filter((c) => c.status === "pass");
  return (
    <div>
      <p className="text-sm font-extrabold">{title}</p>
      {open.length === 0 ? (
        <p className="mt-1 text-xs font-bold text-brand-600">Everything here passes.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {open.map((c) => (
            <li key={c.id} className="flex gap-2 text-sm">
              <span className={`mt-0.5 w-4 shrink-0 text-center font-extrabold ${COLOR[c.status]}`} aria-hidden>{ICON[c.status]}</span>
              <span>
                <span className="sr-only">{WORD[c.status]}: </span>
                <span className="font-bold">{c.label}.</span> <span className="muted">{c.hint}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {done.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-bold text-brand-600">{done.length} passed</summary>
          <ul className="mt-2 space-y-1">
            {done.map((c) => (
              <li key={c.id} className="flex gap-2 text-xs muted">
                <span className="w-4 shrink-0 text-center font-extrabold text-brand-600" aria-hidden>✓</span>
                <span><span className="sr-only">Passed: </span>{c.label}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export default function SeoScorePanel({ input }: { input: SeoCheckInput }) {
  const checks = useMemo(() => runSeoChecks(input), [input]);
  const score = scoreChecks(checks);
  const color = score >= 85 ? "text-brand-600" : score >= 65 ? "text-brand-500" : score >= 40 ? "text-gold-600" : "text-red-600";

  return (
    <div className="card space-y-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-extrabold">SEO and AI visibility</h2>
        <p className={`text-right ${color}`}>
          <span className="text-2xl font-extrabold">{score}</span>
          <span className="text-xs font-bold"> / 100 · {scoreLabel(score)}</span>
        </p>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[#e8ecea] dark:bg-[#1a2a20]" role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label="SEO score">
        <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${score}%` }} />
      </div>
      <Group title="Search basics" checks={checks.filter((c) => c.group === "search")} />
      <Group title="AI and answer engines" checks={checks.filter((c) => c.group === "ai")} />
      <p className="text-xs muted">Advisory only. It never blocks publishing, except for unchecked [VERIFY] facts.</p>
    </div>
  );
}
