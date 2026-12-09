import Link from "next/link";
import type { Metadata } from "next";
import { getCategories, getPublishedPosts } from "@/lib/blog";
import PostCard from "@/components/blog/PostCard";
import { siteConfig } from "@/lib/site";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Blog: JAMB, admission & money tips",
  description: "Updates on JAMB cut-offs, Post-UTME, salary, NYSC and fuel costs, plus how to use Numvera Naija calculators.",
  alternates: {
    canonical: `${siteConfig.url}/blog`,
    types: { "application/rss+xml": `${siteConfig.url}/blog/rss.xml` },
  },
};

export default async function BlogIndex() {
  const [posts, categories] = await Promise.all([getPublishedPosts(), getCategories()]);

  return (
    <main className="section">
      <div className="container">
        <h1 className="text-4xl font-extrabold">Blog</h1>
        <p className="mt-3 max-w-2xl text-lg muted">Admission, money and tool tips for Nigerian students and workers.</p>

        {categories.length > 0 && (
          <nav aria-label="Blog categories" className="mt-6 flex flex-wrap gap-2">
            <span className="rounded-full bg-brand-600 px-4 py-1.5 text-sm font-bold text-white">All</span>
            {categories.map((c) => (
              <Link key={c.id} href={`/blog/category/${c.slug}`} className="rounded-full border border-[#dde6e0] px-4 py-1.5 text-sm font-bold hover:border-brand-600 dark:border-[#2a3d32]">
                {c.name}
              </Link>
            ))}
          </nav>
        )}

        {posts.length === 0 ? (
          <div className="card mt-8 p-10 text-center">
            <p className="font-bold">No posts yet.</p>
            <p className="mt-1 text-sm muted">New articles will appear here soon. Meanwhile, try our <Link href="/tools" className="font-bold text-brand-600">calculators</Link>.</p>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((p, i) => <PostCard key={p.id} post={p} priority={i < 3} />)}
          </div>
        )}
      </div>
    </main>
  );
}
