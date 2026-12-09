import { createPublicClient } from "@/lib/supabase/public";
import type { Category, Post } from "@/lib/blog-utils";

const LIVE = ["published", "scheduled"];
const SELECT = "*, category:categories(id,slug,name)";

function normalize(row: any): Post {
  const category = Array.isArray(row.category) ? row.category[0] ?? null : row.category ?? null;
  return {
    ...row,
    category,
    tags: row.tags ?? [],
    faq: Array.isArray(row.faq) ? row.faq : [],
    related_tools: row.related_tools ?? [],
  } as Post;
}

export async function getPublishedPosts(opts: { categoryId?: string; postType?: "article" | "guide" | "news"; limit?: number } = {}): Promise<Post[]> {
  const db = createPublicClient();
  if (!db) return [];
  let q = db
    .from("posts")
    .select(SELECT)
    .in("status", LIVE)
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(opts.limit ?? 60);
  if (opts.categoryId) q = q.eq("category_id", opts.categoryId);
  if (opts.postType) q = q.eq("post_type", opts.postType);
  const { data, error } = await q;
  if (error || !data) return [];
  return data.map(normalize);
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
  const db = createPublicClient();
  if (!db) return null;
  const { data, error } = await db
    .from("posts")
    .select(SELECT)
    .eq("slug", slug)
    .in("status", LIVE)
    .lte("published_at", new Date().toISOString())
    .maybeSingle();
  if (error || !data) return null;
  return normalize(data);
}

export async function getCategories(): Promise<Category[]> {
  const db = createPublicClient();
  if (!db) return [];
  const { data, error } = await db.from("categories").select("*").order("name");
  if (error || !data) return [];
  return data as Category[];
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const db = createPublicClient();
  if (!db) return null;
  const { data } = await db.from("categories").select("*").eq("slug", slug).maybeSingle();
  return (data as Category) ?? null;
}

export async function getRelatedPosts(post: Post, limit = 3): Promise<Post[]> {
  const same = post.category_id ? await getPublishedPosts({ categoryId: post.category_id, limit: limit + 1 }) : [];
  const picked = same.filter((p) => p.id !== post.id);
  if (picked.length >= limit) return picked.slice(0, limit);
  const latest = await getPublishedPosts({ limit: limit + 3 });
  for (const p of latest) {
    if (p.id !== post.id && !picked.some((x) => x.id === p.id)) picked.push(p);
    if (picked.length >= limit) break;
  }
  return picked.slice(0, limit);
}
