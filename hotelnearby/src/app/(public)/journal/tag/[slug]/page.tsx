import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import { Container, Section } from "@/components/ui/container";
import { Heading, Text } from "@/components/ui/typography";
import { getPublicEnv } from "@/lib/env/public";

type Props = { params: Promise<{ slug: string }> };

async function getTagArticles(slug: string) {
  const env = getPublicEnv();
  if (!env.supabaseUrl || !env.supabaseAnonKey) return null;
  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: tag } = await supabase
    .from("public_journal_tags")
    .select("id,name,slug,article_count")
    .eq("slug", slug)
    .maybeSingle();
  if (!tag) return null;
  const { data: links } = await supabase
    .from("blog_article_tags")
    .select(
      "article:blog_articles!inner(id,slug,title,excerpt,author_display_name,published_at,featured_image_url,featured_image_alt,status)",
    )
    .eq("tag_id", tag.id)
    .eq("article.status", "published")
    .order("article(published_at)", { ascending: false })
    .limit(40);
  const articles = (links ?? [])
    .map((row: any) => row.article)
    .filter((a: any) => a && a.status === "published" && a.published_at && new Date(a.published_at) <= new Date());
  return { tag, articles };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getTagArticles(slug);
  if (!data) return { title: "Tag not found", robots: { index: false, follow: false } };
  return {
    title: `${data.tag.name} – Travel Journal | Hotelnearby`,
    description: `Articles tagged “${data.tag.name}” on the Hotelnearby Travel Journal.`,
    alternates: { canonical: `/journal/tag/${data.tag.slug}` },
    robots: { index: data.articles.length > 0, follow: true },
  };
}

export default async function JournalTagPage({ params }: Props) {
  const { slug } = await params;
  const data = await getTagArticles(slug);
  if (!data) notFound();
  const { tag, articles } = data;

  return (
    <>
      <Section spacing="md">
        <Container>
          <p className="text-xs font-extrabold uppercase tracking-[.18em] text-accent-text">Travel Journal · Tag</p>
          <Heading as="h1" size="display" className="mt-2">
            {tag.name}
          </Heading>
          <Text tone="muted" className="mt-2">
            {tag.article_count} published {tag.article_count === 1 ? "article" : "articles"}
          </Text>
        </Container>
      </Section>
      <Section spacing="lg">
        <Container>
          {articles.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              No published articles for this tag yet.
            </p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {articles.map((article: any) => (
                <Link
                  key={article.id}
                  href={`/journal/${article.slug}`}
                  className="rounded-xl border border-border bg-surface p-5 transition hover:border-accent hover:shadow-sm"
                >
                  {article.featured_image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={article.featured_image_url}
                      alt={article.featured_image_alt || ""}
                      className="mb-3 aspect-[16/10] w-full rounded-lg object-cover"
                    />
                  ) : null}
                  <h2 className="font-extrabold leading-snug">{article.title}</h2>
                  <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{article.excerpt}</p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {article.author_display_name}
                    {article.published_at
                      ? ` · ${new Date(article.published_at).toLocaleDateString("en-NG")}`
                      : ""}
                  </p>
                </Link>
              ))}
            </div>
          )}
          <div className="mt-10">
            <Link href="/journal" className="text-sm font-bold text-accent-text underline">
              ← All journal articles
            </Link>
          </div>
        </Container>
      </Section>
    </>
  );
}
