import Link from "next/link";
import type { Metadata } from "next";
import { getPublishedPosts } from "@/lib/blog";
import { tools } from "@/lib/tools";
import { siteConfig } from "@/lib/site";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Guides: how the numbers work",
  description: "Plain-English guides to JAMB aggregate, CGPA, PAYE tax, NYSC allowance and loans, written to go with our calculators.",
  alternates: { canonical: `${siteConfig.url}/guides` },
};

const GUIDE_TOOLS = ["subject-combination-checker", "post-utme-deadlines"];

export default async function GuidesPage() {
  const guides = await getPublishedPosts({ postType: "guide", limit: 50 });
  const extra = GUIDE_TOOLS.map((s) => tools.find((t) => t.slug === s)).filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <main className="section">
      <div className="container max-w-4xl">
        <h1 className="text-4xl font-extrabold">Helpful guides</h1>
        <p className="mt-3 text-lg muted">Practical explanations so the calculators make sense, not just the final number.</p>

        {guides.length === 0 ? (
          <div className="card mt-8 p-8 text-center">
            <p className="font-bold">Guides are being added.</p>
            <p className="mt-1 text-sm muted">Meanwhile, browse the <Link href="/tools" className="font-bold text-brand-600">calculators</Link> or the <Link href="/blog" className="font-bold text-brand-600">blog</Link>.</p>
          </div>
        ) : (
          <div className="mt-8 space-y-3">
            {guides.map((g) => (
              <Link href={`/blog/${g.slug}`} className="card block p-6 transition hover:bg-[#f7f9f8] dark:hover:bg-[#1a2a20]" key={g.id}>
                <h2 className="text-lg font-bold">{g.title}</h2>
                {g.excerpt && <p className="mt-2 text-sm muted">{g.excerpt}</p>}
              </Link>
            ))}
          </div>
        )}

        <h2 className="mt-12 text-xl font-extrabold">Tools that go with the guides</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {extra.map((t) => (
            <Link key={t.slug} href={t.href} className="card p-5 transition hover:bg-[#f7f9f8] dark:hover:bg-[#1a2a20]">
              <h3 className="font-bold">{t.name}</h3>
              <p className="mt-1 text-sm muted">{t.description}</p>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
