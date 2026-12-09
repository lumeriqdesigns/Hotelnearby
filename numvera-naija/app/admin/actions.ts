"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { slugify, type PostInput } from "@/lib/blog-utils";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function adminClient() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You are signed out. Sign in again." as const };
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return { error: "This account is not allowed to manage the blog." as const };
  return { supabase, email: user.email ?? "" };
}

function refreshPublicPages(slug?: string | null, categorySlug?: string | null) {
  revalidatePath("/");
  revalidatePath("/blog");
  revalidatePath("/sitemap.xml");
  if (slug) revalidatePath(`/blog/${slug}`);
  if (categorySlug) revalidatePath(`/blog/category/${categorySlug}`);
}

export async function savePost(input: PostInput): Promise<Result<{ id: string; slug: string }>> {
  const a = await adminClient();
  if ("error" in a) return { ok: false, error: a.error as string };
  const { supabase, email } = a;

  const title = input.title.trim();
  if (!title) return { ok: false, error: "Add a title before saving." };
  const slug = slugify(input.slug || title);
  if (!slug) return { ok: false, error: "The URL slug is empty. Add a slug or a title." };

  if (input.status !== "draft" && /\[VERIFY/i.test(input.body))
    return { ok: false, error: "The body still has [VERIFY] markers. Check those facts and remove the markers, or save as a draft." };

  let publishedAt = input.published_at;
  if (input.status === "published" && !publishedAt) publishedAt = new Date().toISOString();
  if (input.status === "scheduled") {
    if (!publishedAt) return { ok: false, error: "Pick a publish date and time for a scheduled post." };
    if (new Date(publishedAt).getTime() <= Date.now())
      return { ok: false, error: "A scheduled post needs a future date. Choose Published to go live now." };
  }
  if (input.status === "draft") publishedAt = input.published_at;

  const faq = input.faq
    .map((f) => ({ q: f.q.trim(), a: f.a.trim() }))
    .filter((f) => f.q && f.a);

  const row = {
    slug,
    title,
    excerpt: input.excerpt.trim() || null,
    short_answer: input.short_answer.trim() || null,
    body: input.body,
    cover_image_url: input.cover_image_url.trim() || null,
    cover_image_alt: input.cover_image_alt.trim() || null,
    category_id: input.category_id || null,
    tags: input.tags.map((t) => t.trim()).filter(Boolean),
    post_type: input.post_type,
    status: input.status,
    published_at: publishedAt,
    seo_title: input.seo_title.trim() || null,
    meta_description: input.meta_description.trim() || null,
    focus_keyword: input.focus_keyword.trim() || null,
    canonical_url: input.canonical_url.trim() || null,
    noindex: input.noindex,
    faq,
    related_tools: input.related_tools,
    author_name: input.author_name.trim() || "Numvera Naija Team",
  };

  let oldSlug: string | null = null;
  let id = input.id;

  if (id) {
    const { data: existing } = await supabase.from("posts").select("slug").eq("id", id).maybeSingle();
    oldSlug = existing?.slug ?? null;
    const { error } = await supabase.from("posts").update(row).eq("id", id);
    if (error) return { ok: false, error: friendlyError(error) };
  } else {
    const { data, error } = await supabase.from("posts").insert(row).select("id").single();
    if (error || !data) return { ok: false, error: friendlyError(error) };
    id = data.id as string;
  }

  // Revision history (keep the latest 30 per post)
  await supabase.from("post_revisions").insert({ post_id: id, title, body: input.body, saved_by: email });
  const { data: revs } = await supabase
    .from("post_revisions")
    .select("id")
    .eq("post_id", id)
    .order("created_at", { ascending: false })
    .range(30, 200);
  if (revs?.length) await supabase.from("post_revisions").delete().in("id", revs.map((r) => r.id));

  let categorySlug: string | null = null;
  if (row.category_id) {
    const { data: c } = await supabase.from("categories").select("slug").eq("id", row.category_id).maybeSingle();
    categorySlug = c?.slug ?? null;
  }
  refreshPublicPages(slug, categorySlug);
  if (oldSlug && oldSlug !== slug) revalidatePath(`/blog/${oldSlug}`);

  return { ok: true, id: id as string, slug };
}

export async function deletePost(id: string): Promise<Result> {
  const a = await adminClient();
  if ("error" in a) return { ok: false, error: a.error as string };
  const { data: p } = await a.supabase.from("posts").select("slug").eq("id", id).maybeSingle();
  const { error } = await a.supabase.from("posts").delete().eq("id", id);
  if (error) return { ok: false, error: friendlyError(error) };
  refreshPublicPages(p?.slug);
  return { ok: true };
}

export async function saveCategory(input: {
  id?: string;
  name: string;
  slug: string;
  description: string;
}): Promise<Result> {
  const a = await adminClient();
  if ("error" in a) return { ok: false, error: a.error as string };
  const name = input.name.trim();
  if (!name) return { ok: false, error: "Add a category name." };
  const slug = slugify(input.slug || name);
  const row = { name, slug, description: input.description.trim() || null };
  const { error } = input.id
    ? await a.supabase.from("categories").update(row).eq("id", input.id)
    : await a.supabase.from("categories").insert(row);
  if (error) return { ok: false, error: friendlyError(error) };
  refreshPublicPages(null, slug);
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<Result> {
  const a = await adminClient();
  if ("error" in a) return { ok: false, error: a.error as string };
  const { error } = await a.supabase.from("categories").delete().eq("id", id);
  if (error) return { ok: false, error: friendlyError(error) };
  refreshPublicPages();
  return { ok: true };
}

function friendlyError(error: { code?: string; message?: string } | null): string {
  if (!error) return "Something went wrong. Try again.";
  if (error.code === "23505") return "That slug is already used by another item. Change the slug.";
  return error.message || "Something went wrong. Try again.";
}
