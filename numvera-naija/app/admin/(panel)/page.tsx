import Link from "next/link";
import { requireUser } from "@/lib/admin";
import { formatDate } from "@/lib/blog-utils";
import DeletePostButton from "@/components/admin/DeletePostButton";

export const dynamic = "force-dynamic";

export default async function AdminPosts({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const { supabase } = await requireUser();

  let query = supabase
    .from("posts")
    .select("id,slug,title,status,post_type,published_at,updated_at,category:categories(name)")
    .order("updated_at", { ascending: false });
  if (sp.status && ["draft", "scheduled", "published"].includes(sp.status)) query = query.eq("status", sp.status);
  if (sp.q) query = query.ilike("title", `%${sp.q.replace(/[%,]/g, "")}%`);
  const { data } = await query;
  const posts = (data ?? []) as any[];

  const tabs = [
    { label: "All", value: "" },
    { label: "Published", value: "published" },
    { label: "Scheduled", value: "scheduled" },
    { label: "Drafts", value: "draft" },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Posts</h1>
        <Link href="/admin/posts/new" className="btn btn-primary text-sm">New post</Link>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {tabs.map((t) => {
          const active = (sp.status ?? "") === t.value;
          const href = t.value ? `/admin?status=${t.value}` : "/admin";
          return (
            <Link key={t.label} href={href} className={`rounded-full border px-4 py-1.5 text-sm font-bold ${active ? "border-brand-600 bg-brand-600 text-white" : "border-[#dde6e0] dark:border-[#2a3d32]"}`}>
              {t.label}
            </Link>
          );
        })}
        <form className="ml-auto" action="/admin">
          {sp.status && <input type="hidden" name="status" value={sp.status} />}
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Search titles" className="field !py-1.5 !text-sm" aria-label="Search posts by title" />
        </form>
      </div>

      <div className="card mt-5 overflow-x-auto">
        {posts.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-bold">No posts found.</p>
            <p className="mt-1 text-sm muted">Write your first post to see it here.</p>
            <Link href="/admin/posts/new" className="btn btn-primary mt-4 text-sm">New post</Link>
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#dde6e0] dark:border-[#2a3d32]">
                <th className="p-4">Title</th>
                <th className="p-4">Status</th>
                <th className="p-4">Category</th>
                <th className="p-4">Updated</th>
                <th className="p-4"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {posts.map((p) => {
                const cat = Array.isArray(p.category) ? p.category[0] : p.category;
                return (
                  <tr key={p.id} className="border-b border-[#eef2ef] last:border-0 dark:border-[#1a2a20]">
                    <td className="p-4">
                      <Link href={`/admin/posts/${p.id}`} className="font-bold hover:text-brand-600">{p.title}</Link>
                      <p className="text-xs muted">/blog/{p.slug}</p>
                    </td>
                    <td className="p-4">
                      <span className={`status-pill status-${p.status}`}>{p.status}</span>
                      {p.status === "scheduled" && <p className="mt-1 text-xs muted">{formatDate(p.published_at)}</p>}
                    </td>
                    <td className="p-4">{cat?.name ?? "—"}</td>
                    <td className="p-4 whitespace-nowrap">{formatDate(p.updated_at)}</td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-3 whitespace-nowrap">
                        <Link href={`/admin/posts/${p.id}`} className="font-bold text-brand-600">Edit</Link>
                        {p.status !== "draft" && <Link href={`/blog/${p.slug}`} target="_blank" className="font-bold">View</Link>}
                        <DeletePostButton id={p.id} title={p.title} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
