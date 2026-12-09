import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPostBySlug, getPublishedPosts, getRelatedPosts } from "@/lib/blog";
import { extractHeadings, formatDate, readingTimeMinutes } from "@/lib/blog-utils";
import MarkdownContent from "@/components/blog/MarkdownContent";
import PostCard from "@/components/blog/PostCard";
import FaqBlock from "@/components/FaqBlock";
import AlertCapture from "@/components/AlertCapture";
import { toolMap } from "@/lib/tools";
import { siteConfig } from "@/lib/site";

export const revalidate = 300;

export async function generateStaticParams() {
  const posts = await getPublishedPosts({ limit: 100 });
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "Post not found", robots: { index: false } };
  const title = post.seo_title || post.title;
  const description = post.meta_description || post.excerpt || undefined;
  const url = post.canonical_url || `${siteConfig.url}/blog/${post.slug}`;
  const image = post.cover_image_url || "/og.svg";
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: post.noindex ? { index: false, follow: true } : undefined,
    keywords: [post.focus_keyword, ...post.tags].filter(Boolean) as string[],
    authors: [{ name: post.author_name }],
    openGraph: {
      type: "article",
      title,
      description,
      url,
      siteName: siteConfig.name,
      publishedTime: post.published_at ?? undefined,
      modifiedTime: post.updated_at,
      authors: [post.author_name],
      tags: post.tags,
      images: [{ url: image, alt: post.cover_image_alt || post.title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  const related = await getRelatedPosts(post);
  const headings = extractHeadings(post.body);
  const relatedTools = post.related_tools.map((s) => toolMap[s]).filter(Boolean);
  const url = post.canonical_url || `${siteConfig.url}/blog/${post.slug}`;
  const image = post.cover_image_url || `${siteConfig.url}/og.svg`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.title,
      description: post.meta_description || post.excerpt || undefined,
      image: [image],
      datePublished: post.published_at,
      dateModified: post.updated_at,
      author: { "@type": "Organization", name: post.author_name, url: siteConfig.url },
      publisher: { "@type": "Organization", name: siteConfig.name, url: siteConfig.url },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      keywords: post.tags.join(", ") || undefined,
      wordCount: post.body.split(/\s+/).length,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
        post.post_type === "guide"
          ? { "@type": "ListItem", position: 2, name: "Guides", item: `${siteConfig.url}/guides` }
          : { "@type": "ListItem", position: 2, name: "Blog", item: `${siteConfig.url}/blog` },
        ...(post.category
          ? [{ "@type": "ListItem", position: 3, name: post.category.name, item: `${siteConfig.url}/blog/category/${post.category.slug}` }]
          : []),
        { "@type": "ListItem", position: post.category ? 4 : 3, name: post.title, item: url },
      ],
    },
  ];

  return (
    <main className="section">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="container max-w-3xl">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm muted">
          {post.post_type === "guide" ? <Link href="/guides">Guides</Link> : <Link href="/blog">Blog</Link>}
          {post.category && (
            <>
              <span aria-hidden>→</span>
              <Link href={`/blog/category/${post.category.slug}`}>{post.category.name}</Link>
            </>
          )}
        </nav>

        <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl">{post.title}</h1>
        <p className="mt-3 text-sm muted">
          By {post.author_name} · Published {formatDate(post.published_at)}
          {formatDate(post.updated_at) !== formatDate(post.published_at) && <> · Updated {formatDate(post.updated_at)}</>} · {readingTimeMinutes(post.body)} min read
        </p>

        {post.cover_image_url && (
          <div className="relative mt-6 aspect-[16/9] overflow-hidden rounded-2xl">
            <Image src={post.cover_image_url} alt={post.cover_image_alt || post.title} fill priority sizes="(max-width: 768px) 100vw, 768px" className="object-cover" />
          </div>
        )}

        {post.short_answer && (
          <aside className="mt-6 rounded-2xl border-l-4 border-brand-600 bg-brand-50 p-5 dark:bg-[#0d2418]">
            <p className="text-sm font-extrabold text-brand-700 dark:text-brand-500">Short answer</p>
            <p className="mt-1 leading-7">{post.short_answer}</p>
          </aside>
        )}

        {headings.length >= 3 && (
          <nav aria-label="On this page" className="card mt-6 p-5">
            <p className="font-extrabold">On this page</p>
            <ul className="mt-2 space-y-1 text-sm">
              {headings.map((h) => (
                <li key={h.id} className={h.level === 3 ? "pl-4" : ""}>
                  <a href={`#${h.id}`} className="muted hover:text-brand-600">{h.text}</a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="mt-8">
          <MarkdownContent>{post.body}</MarkdownContent>
        </div>

        {relatedTools.length > 0 && (
          <div className="mt-10">
            <h2 className="text-xl font-extrabold">Try the calculators</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {relatedTools.map((t) => (
                <Link key={t.slug} href={t.href} className="card flex items-center gap-3 p-4 transition hover:bg-[#f7f9f8] dark:hover:bg-[#1a2a20]">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                    <t.icon size={18} />
                  </div>
                  <div>
                    <p className="font-bold">{t.name}</p>
                    <p className="line-clamp-1 text-xs muted">{t.description}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {post.faq.length > 0 && <FaqBlock items={post.faq} />}

        {post.tags.length > 0 && (
          <p className="mt-8 flex flex-wrap gap-2 text-xs font-bold">
            {post.tags.map((t) => <span key={t} className="rounded-full bg-brand-50 px-3 py-1 text-brand-700 dark:bg-[#0d2418] dark:text-brand-500">{t}</span>)}
          </p>
        )}

        <div className="mt-10"><AlertCapture context="JAMB and admission" /></div>
      </article>

      {related.length > 0 && (
        <section className="container mt-14">
          <h2 className="text-2xl font-extrabold">Keep reading</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => <PostCard key={p.id} post={p} />)}
          </div>
        </section>
      )}
    </main>
  );
}
