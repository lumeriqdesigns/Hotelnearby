import { notFound } from "next/navigation";
import { requireUser } from "@/lib/admin";
import PostEditor from "@/components/admin/PostEditor";
import type { Category, Post } from "@/lib/blog-utils";

export const dynamic = "force-dynamic";

export default async function EditPost({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const [{ data: post }, { data: cats }] = await Promise.all([
    supabase.from("posts").select("*").eq("id", id).maybeSingle(),
    supabase.from("categories").select("*").order("name"),
  ]);
  if (!post) notFound();
  return (
    <div>
      <h1 className="mb-5 text-3xl font-extrabold">Edit post</h1>
      <PostEditor categories={(cats ?? []) as Category[]} post={post as unknown as Post} />
    </div>
  );
}
