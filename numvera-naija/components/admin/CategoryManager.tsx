"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveCategory, deleteCategory } from "@/app/admin/actions";
import { slugify, type Category } from "@/lib/blog-utils";

type Draft = { id?: string; name: string; slug: string; description: string };
const empty: Draft = { name: "", slug: "", description: "" };

export default function CategoryManager({ categories, counts }: { categories: Category[]; counts: Record<string, number> }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(empty);
  const [slugTouched, setSlugTouched] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await saveCategory(draft);
    setBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: res.error });
    setMsg({ ok: true, text: draft.id ? "Category saved." : "Category added." });
    setDraft(empty);
    setSlugTouched(false);
    router.refresh();
  }

  async function remove(c: Category) {
    const n = counts[c.id] ?? 0;
    const warn = n ? ` ${n} post(s) will become uncategorised.` : "";
    if (!window.confirm(`Delete category "${c.name}"?${warn}`)) return;
    const res = await deleteCategory(c.id);
    if (!res.ok) return setMsg({ ok: false, text: res.error });
    router.refresh();
  }

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="card overflow-x-auto">
        {categories.length === 0 ? (
          <p className="p-8 text-center text-sm muted">No categories yet. Add your first one.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#dde6e0] dark:border-[#2a3d32]">
                <th className="p-4">Name</th><th className="p-4">Slug</th><th className="p-4">Posts</th><th className="p-4" />
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id} className="border-b border-[#eef2ef] last:border-0 dark:border-[#1a2a20]">
                  <td className="p-4 font-bold">{c.name}</td>
                  <td className="p-4 muted">{c.slug}</td>
                  <td className="p-4">{counts[c.id] ?? 0}</td>
                  <td className="p-4 text-right whitespace-nowrap">
                    <button type="button" className="mr-4 font-bold text-brand-600" onClick={() => { setDraft({ id: c.id, name: c.name, slug: c.slug, description: c.description ?? "" }); setSlugTouched(true); setMsg(null); }}>Edit</button>
                    <button type="button" className="font-bold text-red-600" onClick={() => remove(c)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <form onSubmit={submit} className="card h-fit space-y-4 p-5">
        <h2 className="font-extrabold">{draft.id ? "Edit category" : "Add category"}</h2>
        <div>
          <label className="label" htmlFor="cat-name">Name</label>
          <input id="cat-name" className="field" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value, slug: slugTouched ? draft.slug : slugify(e.target.value) })} required />
        </div>
        <div>
          <label className="label" htmlFor="cat-slug">Slug</label>
          <input id="cat-slug" className="field" value={draft.slug} onChange={(e) => { setSlugTouched(true); setDraft({ ...draft, slug: slugify(e.target.value) }); }} />
        </div>
        <div>
          <label className="label" htmlFor="cat-desc">Description</label>
          <textarea id="cat-desc" rows={3} className="field" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          <p className="mt-1 text-xs muted">Shown at the top of the category page and used as its meta description.</p>
        </div>
        {msg && <p role="status" className={`text-sm font-bold ${msg.ok ? "text-brand-600" : "text-red-600"}`}>{msg.text}</p>}
        <div className="flex gap-2">
          <button className="btn btn-primary text-sm" disabled={busy}>{busy ? "Saving…" : draft.id ? "Save changes" : "Add category"}</button>
          {draft.id && <button type="button" className="btn btn-secondary text-sm" onClick={() => { setDraft(empty); setSlugTouched(false); }}>Cancel</button>}
        </div>
      </form>
    </div>
  );
}
