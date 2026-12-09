import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCategories, getCategoryBySlug, getPublishedPosts } from "@/lib/blog";
import PostCard from "@/components/blog/PostCard";
import { siteConfig } from "@/lib/site";

export const revalidate = 300;

export async function generateStaticParams() {
  return (await getCategories()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const cat = await getCategoryBySlug(slug);
  if (!cat) return {};
  return {
    title: `${cat.name}: articles and guides`,
    description: cat.description || `Articles and guides about ${cat.name} from Numvera Naija.`,
    alternates: { canonical: `${siteConfig.url}/blog/category/${cat.slug}` },
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cat = await getCategoryBySlug(slug);
  if (!cat) notFound();
  const [posts, categories] = await Promise.all([getPublishedPosts({ categoryId: cat.id }), getCategories()]);

  return (
    <main className="section">
      <div className="container">
        <p className="text-sm muted"><Link href="/blog">Blog</Link></p>
        <h1 className="mt-2 text-4xl font-extrabold">{cat.name}</h1>
        {cat.description && <p className="mt-3 max-w-2xl text-lg muted">{cat.description}</p>}

        <nav aria-label="Blog categories" className="mt-6 flex flex-wrap gap-2">
          <Link href="/blog" className="rounded-full border border-[#dde6e0] px-4 py-1.5 text-sm font-bold hover:border-brand-600 dark:border-[#2a3d32]">All</Link>
          {categories.map((c) => (
            <Link key={c.id} href={`/blog/category/${c.slug}`} className={`rounded-full px-4 py-1.5 text-sm font-bold ${c.id === cat.id ? "bg-brand-600 text-white" : "border border-[#dde6e0] hover:border-brand-600 dark:border-[#2a3d32]"}`}>
              {c.name}
            </Link>
          ))}
        </nav>

        {posts.length === 0 ? (
          <div className="card mt-8 p-10 text-center">
            <p className="font-bold">No posts in this category yet.</p>
            <Link href="/blog" className="mt-3 inline-block text-sm font-bold text-brand-600">See all posts</Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => <PostCard key={p.id} post={p} />)}
          </div>
        )}
      </div>
    </main>
  );
}
