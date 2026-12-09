"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";

export type SearchTool = { slug: string; name: string; description: string; category: string; href: string };

/** The only client-side piece of the homepage hero. Receives plain data (no icon components). */
export default function ToolSearch({ tools }: { tools: SearchTool[] }) {
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    return tools.filter((t) => `${t.name} ${t.description} ${t.category}`.toLowerCase().includes(needle)).slice(0, 6);
  }, [q, tools]);

  return (
    <div role="search" className="max-w-xl">
      <div className="flex items-center gap-3 rounded-2xl border border-white/20 bg-white p-3 shadow-soft">
        <Search className="shrink-0 text-[#6b776f]" aria-hidden />
        <input
          aria-label="Search for a tool"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search CGPA, salary, NYSC, fuel…"
          className="w-full bg-transparent text-[#0f1a14] outline-none placeholder:text-[#6b776f]"
        />
      </div>
      {q.trim() && (
        <div className="mt-2 rounded-xl border bg-white p-2 text-sm text-[#0f1a14]" aria-live="polite">
          {results.length ? (
            results.map((t) => (
              <Link key={t.slug} href={t.href} className="block rounded-lg p-2 hover:bg-[#f7f9f8]">
                <span className="font-bold">{t.name}</span>
                <span className="block text-xs text-[#5c6b62]">{t.description}</span>
              </Link>
            ))
          ) : (
            <p className="p-2 text-[#5c6b62]">No matching tool. Try “JAMB”, “tax” or “fuel”.</p>
          )}
        </div>
      )}
    </div>
  );
}
