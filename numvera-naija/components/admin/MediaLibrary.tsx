"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { compressToWebp } from "@/lib/image-compress";
import { slugify } from "@/lib/blog-utils";

const BUCKET = "blog-images";
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
const MAX_MB = 10;

type Item = { name: string; url: string; size?: number };

export default function MediaLibrary({ onSelect }: { onSelect?: (url: string, name: string) => void }) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const sb = createBrowserSupabase();
    const { data, error } = await sb.storage.from(BUCKET).list("", { limit: 200, sortBy: { column: "created_at", order: "desc" } });
    if (error) setMsg({ ok: false, text: "Could not load images. Check that you ran schema.sql." });
    setItems(
      (data ?? [])
        .filter((f) => f.name && !f.name.startsWith("."))
        .map((f) => ({ name: f.name, url: sb.storage.from(BUCKET).getPublicUrl(f.name).data.publicUrl, size: (f.metadata as any)?.size }))
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setMsg(null);
    const sb = createBrowserSupabase();
    let done = 0;
    for (const file of Array.from(files)) {
      if (!ALLOWED.includes(file.type)) {
        setMsg({ ok: false, text: `${file.name}: use a JPG, PNG or WebP image.` });
        continue;
      }
      if (file.size > MAX_MB * 1024 * 1024) {
        setMsg({ ok: false, text: `${file.name} is over ${MAX_MB} MB. Use a smaller image.` });
        continue;
      }
      try {
        const blob = await compressToWebp(file);
        const base = slugify(file.name.replace(/\.[^.]+$/, "")) || "image";
        const path = `${Date.now().toString(36)}-${base}.webp`;
        const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: "image/webp", cacheControl: "31536000" });
        if (error) throw error;
        done++;
      } catch (e: any) {
        setMsg({ ok: false, text: `${file.name}: ${e?.message ?? "upload failed"}` });
      }
    }
    setBusy(false);
    if (done) setMsg({ ok: true, text: `${done} image${done > 1 ? "s" : ""} uploaded.` });
    if (input.current) input.current.value = "";
    load();
  }

  async function remove(item: Item) {
    if (!window.confirm("Delete this image? Posts that use it will show a broken image.")) return;
    const { error } = await createBrowserSupabase().storage.from(BUCKET).remove([item.name]);
    if (error) setMsg({ ok: false, text: error.message });
    else load();
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <input ref={input} type="file" accept={ALLOWED.join(",")} multiple className="hidden" id="media-upload" onChange={(e) => upload(e.target.files)} />
        <label htmlFor="media-upload" className={`btn btn-primary text-sm ${busy ? "pointer-events-none opacity-60" : "cursor-pointer"}`}>
          {busy ? "Uploading…" : "Upload images"}
        </label>
        {msg && <p role="status" className={`text-sm font-bold ${msg.ok ? "text-brand-600" : "text-red-600"}`}>{msg.text}</p>}
      </div>

      {loading ? (
        <p className="mt-6 text-sm muted">Loading images…</p>
      ) : items.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-[#c5d4cb] p-8 text-center text-sm muted">No images yet. Upload one to use it in a post.</p>
      ) : (
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((it) => (
            <li key={it.name} className="card overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.url} alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />
              <div className="space-y-2 p-2">
                <p className="truncate text-xs muted" title={it.name}>{it.name}</p>
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  {onSelect && <button type="button" className="text-brand-600" onClick={() => onSelect(it.url, it.name)}>Use</button>}
                  <button type="button" onClick={async () => { await navigator.clipboard.writeText(it.url); setMsg({ ok: true, text: "Image URL copied." }); }}>Copy URL</button>
                  <button type="button" className="text-red-600" onClick={() => remove(it)}>Delete</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
