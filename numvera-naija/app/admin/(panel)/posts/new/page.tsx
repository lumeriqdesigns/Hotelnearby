import { requireUser } from "@/lib/admin";
import PostEditor from "@/components/admin/PostEditor";
import type { Category } from "@/lib/blog-utils";

export const dynamic = "force-dynamic";

export default async function NewPost() {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("categories").select("*").order("name");
  return (
    <div>
      <h1 className="mb-5 text-3xl font-extrabold">New post</h1>
      <PostEditor categories={(data ?? []) as Category[]} />
    </div>
  );
}
