import { requireUser } from "@/lib/admin";
import CategoryManager from "@/components/admin/CategoryManager";
import type { Category } from "@/lib/blog-utils";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const { supabase } = await requireUser();
  const [{ data: cats }, { data: posts }] = await Promise.all([
    supabase.from("categories").select("*").order("name"),
    supabase.from("posts").select("category_id"),
  ]);
  const counts: Record<string, number> = {};
  (posts ?? []).forEach((p: any) => {
    if (p.category_id) counts[p.category_id] = (counts[p.category_id] ?? 0) + 1;
  });
  return (
    <div>
      <h1 className="text-3xl font-extrabold">Categories</h1>
      <p className="mt-2 text-sm muted">Each category gets its own page at /blog/category/your-slug.</p>
      <CategoryManager categories={(cats ?? []) as Category[]} counts={counts} />
    </div>
  );
}
