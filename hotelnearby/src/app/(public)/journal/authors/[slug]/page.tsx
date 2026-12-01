import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import { Container, Section } from "@/components/ui/container";
import { Heading, Text } from "@/components/ui/typography";
import { getPublicEnv } from "@/lib/env/public";

type Props = { params: Promise<{ slug: string }> };

async function getAuthor(slug: string) {
  const env = getPublicEnv();
  if (!env.supabaseUrl || !env.supabaseAnonKey) return null;
  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: profile } = await supabase
    .from("journal_author_profiles")
    .select("user_id,display_name,slug,bio,avatar_url")
    .eq("slug", slug)
    .eq("is_public", true)
    .maybeSingle();
  if (!profile) return null;
  const { data: articles } = await supabase
    .from("blog_articles")
    .select("id,slug,title,excerpt,published_at,featured_image_url,featured_image_alt")
    .eq("author_id", profile.user_id)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(30);
  return { profile, articles: articles ?? [] };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getAuthor(slug);
  if (!data) return { title: "Author not found", robots: { index: false, follow: false } };
  return {
    title: `${data.profile.display_name} – Travel Journal authors | Hotelnearby`,
    description: data.profile.bio?.slice(0, 160) || `Articles by ${data.profile.display_name} on the Hotelnearby Travel Journal.`,
    alternates: { canonical: `/journal/authors/${data.profile.slug}` },
    robots: { index: data.articles.length > 0, follow: true },
  };
}

export default async function JournalAuthorPage({ params }: Props) {
  const { slug } = await params;
  const data = await getAuthor(slug);
  if (!data) notFound();
  const { profile, articles } = data;

  return (
    <>
      <Section spacing="md">
        <Container>
          <div className="flex flex-wrap items-start gap-5">
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt="" className="size-20 rounded-full object-cover" />
            ) : (
              <div className="flex size-20 items-center justify-center rounded-full bg-surface-muted text-2xl font-extrabold">
                {profile.display_name.slice(0, 1)}
              </div>
            )}
            <div className="min-w-0 max-w-2xl">
              <p className="text-xs font-extrabold uppercase tracking-[.18em] text-accent-text">Journal author</p>
              <Heading as="h1" size="display" className="mt-2">
                {profile.display_name}
              </Heading>
              {profile.bio ? <Text tone="muted" className="mt-3">{profile.bio}</Text> : null}
            </div>
          </div>
        </Container>
      </Section>
      <Section spacing="lg">
        <Container>
          <Heading as="h2" size="h2">
            Published articles
          </Heading>
          {articles.length === 0 ? (
            <p className="mt-6 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              No published articles yet.
            </p>
          ) : (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {articles.map((article) => (
                <Link
                  key={article.id}
                  href={`/journal/${article.slug}`}
                  className="rounded-xl border border-border bg-surface p-5 hover:border-accent"
                >
                  <h3 className="font-extrabold">{article.title}</h3>
                  <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{article.excerpt}</p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {article.published_at
                      ? new Date(article.published_at).toLocaleDateString("en-NG")
                      : ""}
                  </p>
                </Link>
              ))}
            </div>
          )}
          <div className="mt-10">
            <Link href="/journal" className="text-sm font-bold text-accent-text underline">
              ← Travel Journal
            </Link>
          </div>
        </Container>
      </Section>
    </>
  );
}
