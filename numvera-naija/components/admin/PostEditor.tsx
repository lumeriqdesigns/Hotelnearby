"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { tools } from "@/lib/tools";
import { savePost } from "@/app/admin/actions";
import { slugify, wordCount, readingTimeMinutes, type Category, type Faq, type Post, type PostStatus, type PostType } from "@/lib/blog-utils";
import MarkdownContent from "@/components/blog/MarkdownContent";
import MediaLibrary from "./MediaLibrary";
import AiAssistant, { type SeoApply } from "./AiAssistant";
import SeoScorePanel from "./SeoScorePanel";
import { siteConfig } from "@/lib/site";

type Form = {
  title: string; slug: string; excerpt: string; short_answer: string; body: string;
  cover_image_url: string; cover_image_alt: string; category_id: string; tagsText: string;
  post_type: PostType; status: PostStatus; published_local: string;
  seo_title: string; meta_description: string; focus_keyword: string; canonical_url: string; noindex: boolean;
  faq: Faq[]; related_tools: string[]; author_name: string;
};

function toLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function initial(post?: Post): Form {
  return {
    title: post?.title ?? "", slug: post?.slug ?? "", excerpt: post?.excerpt ?? "", short_answer: post?.short_answer ?? "",
    body: post?.body ?? "", cover_image_url: post?.cover_image_url ?? "", cover_image_alt: post?.cover_image_alt ?? "",
    category_id: post?.category_id ?? "", tagsText: (post?.tags ?? []).join(", "),
    post_type: post?.post_type ?? "article", status: post?.status ?? "draft", published_local: toLocalInput(post?.published_at),
    seo_title: post?.seo_title ?? "", meta_description: post?.meta_description ?? "", focus_keyword: post?.focus_keyword ?? "",
    canonical_url: post?.canonical_url ?? "", noindex: post?.noindex ?? false,
    faq: post?.faq ?? [], related_tools: post?.related_tools ?? [], author_name: post?.author_name ?? "Numvera Naija Team",
  };
}

function Counter({ value, min, max }: { value: number; min: number; max: number }) {
  const ok = value >= min && value <= max;
  return <span className={`text-xs font-bold ${value === 0 ? "muted" : ok ? "text-brand-600" : "text-gold-600"}`}>{value} / {max}</span>;
}

export default function PostEditor({ categories, post }: { categories: Category[]; post?: Post }) {
  const router = useRouter();
  const [form, setForm] = useState<Form>(() => initial(post));
  const [id, setId] = useState<string | undefined>(post?.id);
  const [slugTouched, setSlugTouched] = useState(Boolean(post));
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [picker, setPicker] = useState<null | "cover" | "inline">(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setDirty(true);
  }

  /* ---- Markdown toolbar ---- */
  function edit(fn: (value: string, s: number, e: number) => { text: string; from: number; to: number }) {
    const el = ta.current;
    if (!el) return;
    const r = fn(form.body, el.selectionStart, el.selectionEnd);
    set("body", r.text);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(r.from, r.to); });
  }
  const wrap = (pre: string, suf = pre, ph = "text") =>
    edit((v, s, e) => {
      const sel = v.slice(s, e) || ph;
      return { text: v.slice(0, s) + pre + sel + suf + v.slice(e), from: s + pre.length, to: s + pre.length + sel.length };
    });
  const linePrefix = (prefix: string | ((i: number) => string), ph = "Text") =>
    edit((v, s, e) => {
      const start = v.lastIndexOf("\n", s - 1) + 1;
      const endIdx = v.indexOf("\n", e); const end = endIdx === -1 ? v.length : endIdx;
      const block = (v.slice(start, end) || ph).split("\n").map((l, i) => (typeof prefix === "function" ? prefix(i) : prefix) + l).join("\n");
      return { text: v.slice(0, start) + block + v.slice(end), from: start, to: start + block.length };
    });
  const insert = (snippet: string) =>
    edit((v, s) => {
      const pre = s > 0 && !v.slice(0, s).endsWith("\n\n") ? (v.slice(0, s).endsWith("\n") ? "\n" : "\n\n") : "";
      const text = v.slice(0, s) + pre + snippet + "\n\n" + v.slice(s);
      const pos = s + pre.length + snippet.length + 2;
      return { text, from: pos, to: pos };
    });

  const toolbar: [string, () => void][] = [
    ["H2", () => linePrefix("## ", "Heading")],
    ["H3", () => linePrefix("### ", "Heading")],
    ["Bold", () => wrap("**")],
    ["Italic", () => wrap("*")],
    ["Link", () => wrap("[", "](https://)", "link text")],
    ["Bullets", () => linePrefix("- ", "Item")],
    ["Numbered", () => linePrefix((i) => `${i + 1}. `, "Item")],
    ["Quote", () => linePrefix("> ", "Quote")],
    ["Table", () => insert("| Column A | Column B |\n| --- | --- |\n| Value | Value |")],
    ["Image", () => setPicker("inline")],
  ];

  /* ---- AI assistant hooks ---- */
  const getSelection = () => {
    const el = ta.current;
    if (!el) return null;
    return { start: el.selectionStart, end: el.selectionEnd, text: form.body.slice(el.selectionStart, el.selectionEnd) };
  };
  const aiInsert = (text: string) => {
    if (ta.current) insert(text.trim());
    else set("body", form.body.trimEnd() + "\n\n" + text.trim() + "\n");
  };
  const aiAppend = (text: string) => set("body", (form.body.trimEnd() ? form.body.trimEnd() + "\n\n" : "") + text.trim() + "\n");
  const aiReplaceRange = (start: number, end: number, original: string, text: string) => {
    let s = start, e = end;
    if (form.body.slice(s, e) !== original) {
      s = form.body.indexOf(original);
      if (s < 0) return false;
      e = s + original.length;
    }
    set("body", form.body.slice(0, s) + text.trim() + form.body.slice(e));
    return true;
  };
  const aiApplySeo = (f: SeoApply) => {
    setForm((prev) => ({
      ...prev,
      ...(f.seo_title !== undefined && { seo_title: f.seo_title }),
      ...(f.meta_description !== undefined && { meta_description: f.meta_description }),
      ...(f.excerpt !== undefined && { excerpt: f.excerpt }),
      ...(f.short_answer !== undefined && { short_answer: f.short_answer }),
      ...(f.slug !== undefined && { slug: slugify(f.slug) }),
      ...(f.focus_keyword !== undefined && { focus_keyword: f.focus_keyword }),
      ...(f.tags !== undefined && { tagsText: f.tags.join(", ") }),
      ...(f.faq !== undefined && { faq: f.faq }),
      ...(f.related_tools !== undefined && { related_tools: f.related_tools }),
    }));
    if (f.slug !== undefined) setSlugTouched(true);
    setDirty(true);
  };
  const verifyCount = (form.body.match(/\[VERIFY/g) ?? []).length;

  /* ---- Derived ---- */
  const seoTitle = form.seo_title || form.title;
  const seoDesc = form.meta_description || form.excerpt;
  const words = wordCount(form.body);
  const slugForUrl = slugify(form.slug || form.title) || "your-post-url";

  async function save(status?: PostStatus) {
    setSaving(true);
    setMsg(null);
    const nextStatus = status ?? form.status;
    const res = await savePost({
      id,
      title: form.title, slug: form.slug, excerpt: form.excerpt, short_answer: form.short_answer, body: form.body,
      cover_image_url: form.cover_image_url, cover_image_alt: form.cover_image_alt,
      category_id: form.category_id || null,
      tags: form.tagsText.split(",").map((t) => t.trim()).filter(Boolean),
      post_type: form.post_type, status: nextStatus,
      published_at: form.published_local ? new Date(form.published_local).toISOString() : null,
      seo_title: form.seo_title, meta_description: form.meta_description, focus_keyword: form.focus_keyword,
      canonical_url: form.canonical_url, noindex: form.noindex,
      faq: form.faq, related_tools: form.related_tools, author_name: form.author_name,
    });
    setSaving(false);
    if (!res.ok) return setMsg({ ok: false, text: res.error });
    setDirty(false);
    setForm((f) => ({ ...f, slug: res.slug, status: nextStatus }));
    setMsg({ ok: true, text: nextStatus === "published" ? "Published. The live page will update within moments." : nextStatus === "scheduled" ? "Scheduled." : "Draft saved." });
    if (!id) {
      setId(res.id);
      router.replace(`/admin/posts/${res.id}`);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      {/* ---------- Main column ---------- */}
      <div className="min-w-0 space-y-5">
        <div className="card space-y-4 p-5">
          <div>
            <label className="label" htmlFor="title">Title</label>
            <input id="title" className="field !text-lg !font-bold" value={form.title} placeholder="e.g. How to calculate your JAMB aggregate score" onChange={(e) => { set("title", e.target.value); if (!slugTouched) set("slug", slugify(e.target.value)); }} />
          </div>
          <div>
            <label className="label" htmlFor="slug">URL slug</label>
            <div className="flex items-center gap-2 text-sm">
              <span className="muted shrink-0">/blog/</span>
              <input id="slug" className="field !py-2" value={form.slug} onChange={(e) => { setSlugTouched(true); set("slug", slugify(e.target.value)); }} />
            </div>
            {post?.status === "published" && <p className="mt-1 text-xs text-gold-600">Changing the slug of a published post breaks links to the old address.</p>}
          </div>
          <div>
            <div className="flex items-center justify-between"><label className="label" htmlFor="excerpt">Excerpt</label><Counter value={form.excerpt.length} min={80} max={200} /></div>
            <textarea id="excerpt" rows={2} className="field" value={form.excerpt} onChange={(e) => set("excerpt", e.target.value)} placeholder="One or two sentences shown on blog cards." />
          </div>
          <div>
            <label className="label" htmlFor="short">Short answer (for search and AI answers)</label>
            <textarea id="short" rows={3} className="field" value={form.short_answer} onChange={(e) => set("short_answer", e.target.value)} placeholder="Answer the main question in 40 to 60 words. It appears in a highlighted box at the top of the post." />
            <p className="mt-1 text-xs muted">{wordCount(form.short_answer)} words. Aim for 40 to 60.</p>
          </div>
        </div>

        <AiAssistant
          title={form.title}
          keyword={form.focus_keyword}
          body={form.body}
          slugLocked={post?.status === "published"}
          getSelection={getSelection}
          onInsert={aiInsert}
          onAppend={aiAppend}
          onReplaceBody={(t) => set("body", t.trim() + "\n")}
          onReplaceRange={aiReplaceRange}
          onApplySeo={aiApplySeo}
        />

        <div className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1">
              {(["write", "preview"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${tab === t ? "bg-brand-600 text-white" : "hover:bg-brand-50 dark:hover:bg-[#1a2a20]"}`}>{t === "write" ? "Write" : "Preview"}</button>
              ))}
            </div>
            <p className="text-xs muted">{words} words · {readingTimeMinutes(form.body)} min read</p>
          </div>

          {tab === "write" ? (
            <>
              <div className="mt-3 flex flex-wrap items-center gap-1" role="toolbar" aria-label="Formatting">
                {toolbar.map(([label, fn]) => (
                  <button key={label} type="button" onClick={fn} className="rounded-lg border border-[#dde6e0] px-2.5 py-1 text-xs font-bold hover:bg-brand-50 dark:border-[#2a3d32] dark:hover:bg-[#1a2a20]">{label}</button>
                ))}
                <select aria-label="Link to a tool" className="field !w-auto !rounded-lg !py-1 !text-xs" value="" onChange={(e) => { const t = tools.find((x) => x.slug === e.target.value); if (t) wrap("[", `](${t.href})`, t.name); }}>
                  <option value="">Link to a tool…</option>
                  {tools.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
                </select>
              </div>
              <textarea ref={ta} aria-label="Post body in Markdown" className="field mt-3 min-h-[520px] font-mono !text-sm leading-6" value={form.body} onChange={(e) => set("body", e.target.value)} placeholder={"Write in Markdown.\n\n## Use H2 for main sections\nShort paragraphs. Link to a tool using the dropdown above."} />
            </>
          ) : (
            <div className="mt-4 min-h-[300px]">
              {form.short_answer && <p className="mb-5 rounded-xl border-l-4 border-brand-600 bg-brand-50 p-4 text-sm font-bold text-brand-900 dark:bg-[#0d2418] dark:text-[#e8f0eb]">{form.short_answer}</p>}
              {form.body.trim() ? <MarkdownContent>{form.body}</MarkdownContent> : <p className="text-sm muted">Nothing to preview yet.</p>}
            </div>
          )}
        </div>

        <div className="card space-y-4 p-5">
          <div>
            <h2 className="font-extrabold">FAQ</h2>
            <p className="mt-1 text-sm muted">Real questions people search for. These show under the post and are marked up for Google and AI search.</p>
          </div>
          {form.faq.map((f, i) => (
            <div key={i} className="space-y-2 rounded-xl border border-[#dde6e0] p-3 dark:border-[#2a3d32]">
              <input aria-label={`Question ${i + 1}`} className="field !py-2" placeholder="Question" value={f.q} onChange={(e) => set("faq", form.faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))} />
              <textarea aria-label={`Answer ${i + 1}`} rows={3} className="field" placeholder="Answer" value={f.a} onChange={(e) => set("faq", form.faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} />
              <button type="button" className="text-sm font-bold text-red-600" onClick={() => set("faq", form.faq.filter((_, j) => j !== i))}>Remove question</button>
            </div>
          ))}
          <button type="button" className="btn btn-secondary text-sm" onClick={() => set("faq", [...form.faq, { q: "", a: "" }])}>Add question</button>
        </div>
      </div>

      {/* ---------- Sidebar ---------- */}
      <aside className="space-y-5">
        <div className="card space-y-4 p-5 xl:sticky xl:top-20">
          <div>
            <label className="label" htmlFor="status">Status</label>
            <select id="status" className="field" value={form.status} onChange={(e) => set("status", e.target.value as PostStatus)}>
              <option value="draft">Draft (hidden)</option>
              <option value="published">Published</option>
              <option value="scheduled">Scheduled</option>
            </select>
          </div>
          {form.status !== "draft" && (
            <div>
              <label className="label" htmlFor="pubdate">{form.status === "scheduled" ? "Go live on" : "Publish date"}</label>
              <input id="pubdate" type="datetime-local" className="field" value={form.published_local} onChange={(e) => set("published_local", e.target.value)} />
              {form.status === "published" && <p className="mt-1 text-xs muted">Leave empty to publish now.</p>}
            </div>
          )}
          {verifyCount > 0 && <p className="rounded-xl bg-gold-50 p-3 text-xs font-bold text-gold-600 dark:bg-[#2a2410]">{verifyCount} [VERIFY] marker{verifyCount > 1 ? "s" : ""} left in the body. Check each fact and delete the marker before publishing.</p>}
          {msg && <p role="status" className={`text-sm font-bold ${msg.ok ? "text-brand-600" : "text-red-600"}`}>{msg.text}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary text-sm" disabled={saving} onClick={() => save()}>
              {saving ? "Saving…" : form.status === "published" ? "Save and publish" : form.status === "scheduled" ? "Schedule post" : "Save draft"}
            </button>
            {form.status !== "published" && (
              <button type="button" className="btn btn-gold text-sm" disabled={saving} onClick={() => { set("status", "published"); save("published"); }}>Publish now</button>
            )}
          </div>
          {id && form.status === "published" && <Link href={`/blog/${form.slug}`} target="_blank" className="block text-sm font-bold text-brand-600">View live post</Link>}
          {dirty && <p className="text-xs text-gold-600">You have unsaved changes.</p>}
        </div>

        <SeoScorePanel
          input={{
            title: form.title, slug: form.slug, excerpt: form.excerpt, short_answer: form.short_answer, body: form.body,
            cover_image_url: form.cover_image_url, cover_image_alt: form.cover_image_alt, category_id: form.category_id,
            seo_title: form.seo_title, meta_description: form.meta_description, focus_keyword: form.focus_keyword,
            faq: form.faq, related_tools: form.related_tools,
          }}
        />

        <div className="card space-y-4 p-5">
          <h2 className="font-extrabold">Organise</h2>
          <div>
            <label className="label" htmlFor="cat">Category</label>
            <select id="cat" className="field" value={form.category_id} onChange={(e) => set("category_id", e.target.value)}>
              <option value="">No category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="type">Type</label>
            <select id="type" className="field" value={form.post_type} onChange={(e) => set("post_type", e.target.value as PostType)}>
              <option value="article">Article</option>
              <option value="guide">Guide (evergreen)</option>
              <option value="news">News update</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="tags">Tags</label>
            <input id="tags" className="field" value={form.tagsText} onChange={(e) => set("tagsText", e.target.value)} placeholder="jamb, post-utme, unilag" />
            <p className="mt-1 text-xs muted">Separate with commas.</p>
          </div>
          <div>
            <label className="label" htmlFor="author">Author name</label>
            <input id="author" className="field" value={form.author_name} onChange={(e) => set("author_name", e.target.value)} />
          </div>
        </div>

        <div className="card space-y-3 p-5">
          <h2 className="font-extrabold">Cover image</h2>
          {form.cover_image_url ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={form.cover_image_url} alt="" className="aspect-[16/9] w-full rounded-xl object-cover" />
              <div>
                <label className="label" htmlFor="alt">Alt text (describe the image)</label>
                <input id="alt" className="field" value={form.cover_image_alt} onChange={(e) => set("cover_image_alt", e.target.value)} />
                {!form.cover_image_alt && <p className="mt-1 text-xs text-gold-600">Add alt text. It helps accessibility and image search.</p>}
              </div>
              <div className="flex gap-3 text-sm font-bold">
                <button type="button" className="text-brand-600" onClick={() => setPicker("cover")}>Change</button>
                <button type="button" className="text-red-600" onClick={() => { set("cover_image_url", ""); set("cover_image_alt", ""); }}>Remove</button>
              </div>
            </>
          ) : (
            <button type="button" className="btn btn-secondary w-full text-sm" onClick={() => setPicker("cover")}>Choose or upload image</button>
          )}
        </div>

        <div className="card space-y-4 p-5">
          <h2 className="font-extrabold">Search appearance</h2>
          <div className="rounded-xl bg-[#f7f9f8] p-3 text-sm dark:bg-[#0d1812]">
            <p className="truncate text-xs muted">{siteConfig.url.replace("https://", "")} › blog › {slugForUrl}</p>
            <p className="mt-1 line-clamp-1 font-bold text-[#1a0dab] dark:text-[#8ab4f8]">{seoTitle ? seoTitle.slice(0, 62) : "Page title"}</p>
            <p className="mt-0.5 text-xs muted">{seoDesc ? seoDesc.slice(0, 160) : "Meta description appears here."}</p>
          </div>
          <div>
            <div className="flex items-center justify-between"><label className="label" htmlFor="seot">SEO title</label><Counter value={seoTitle.length} min={30} max={60} /></div>
            <input id="seot" className="field" value={form.seo_title} onChange={(e) => set("seo_title", e.target.value)} placeholder={form.title || "Defaults to the post title"} />
          </div>
          <div>
            <div className="flex items-center justify-between"><label className="label" htmlFor="seod">Meta description</label><Counter value={seoDesc.length} min={70} max={160} /></div>
            <textarea id="seod" rows={3} className="field" value={form.meta_description} onChange={(e) => set("meta_description", e.target.value)} placeholder="Defaults to the excerpt" />
          </div>
          <div>
            <label className="label" htmlFor="kw">Focus keyword</label>
            <input id="kw" className="field" value={form.focus_keyword} onChange={(e) => set("focus_keyword", e.target.value)} placeholder="jamb aggregate calculator" />
          </div>
          <div>
            <label className="label" htmlFor="canon">Canonical URL (optional)</label>
            <input id="canon" className="field" value={form.canonical_url} onChange={(e) => set("canonical_url", e.target.value)} placeholder="Leave empty to use this post's own address" />
          </div>
          <label className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={form.noindex} onChange={(e) => set("noindex", e.target.checked)} /> Hide from search engines (noindex)
          </label>
        </div>

        <div className="card p-5">
          <h2 className="font-extrabold">Related tools</h2>
          <p className="mt-1 text-xs muted">Shown as buttons under the post. This links readers into your calculators.</p>
          <div className="mt-3 max-h-56 space-y-1 overflow-y-auto pr-1">
            {tools.map((t) => (
              <label key={t.slug} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.related_tools.includes(t.slug)} onChange={(e) => set("related_tools", e.target.checked ? [...form.related_tools, t.slug] : form.related_tools.filter((x) => x !== t.slug))} />
                {t.name}
              </label>
            ))}
          </div>
        </div>
      </aside>

      {/* ---------- Image picker modal ---------- */}
      {picker && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Choose an image">
          <div className="card max-h-[85vh] w-full max-w-4xl overflow-y-auto p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-extrabold">{picker === "cover" ? "Choose cover image" : "Insert image"}</h2>
              <button type="button" className="btn btn-secondary text-sm" onClick={() => setPicker(null)}>Close</button>
            </div>
            <MediaLibrary
              onSelect={(url, name) => {
                if (picker === "cover") set("cover_image_url", url);
                else insert(`![Describe this image](${url})`);
                setPicker(null);
                void name;
              }}
            />
            {picker === "inline" && <p className="mt-4 text-xs muted">After inserting, replace “Describe this image” with real alt text.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
