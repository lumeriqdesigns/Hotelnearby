import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, CheckCircle2, Shield, Zap, Smartphone } from "lucide-react";
import { tools } from "@/lib/tools";
import { siteConfig } from "@/lib/site";
import { getPublishedPosts } from "@/lib/blog";
import ToolCard from "@/components/ToolCard";
import PostCard from "@/components/blog/PostCard";
import FaqBlock from "@/components/FaqBlock";
import AlertCapture from "@/components/AlertCapture";
import ToolSearch from "@/components/home/ToolSearch";

// New blog posts appear here within 5 minutes, or immediately when published from the admin.
export const revalidate = 300;

export const metadata: Metadata = {
  title: { absolute: "Numvera Naija: Free JAMB, CGPA, Salary & NYSC Calculators" },
  description:
    "Free Nigerian calculators and plain-English guides: JAMB aggregate and cut-offs, Post-UTME dates, salary and PAYE, CGPA, NYSC allowance, fuel and loans.",
  alternates: { canonical: "/" },
};

/** What most visitors come for, in the order we show it. */
const POPULAR = [
  "jamb-calculator",
  "salary-calculator",
  "cgpa-calculator",
  "post-utme-deadlines",
  "nysc-calculator",
  "subject-combination-checker",
];

/** One-tap starting points by what the visitor is trying to do. */
const INTENTS = [
  { label: "Calculate my JAMB aggregate", href: "/tools/jamb-calculator" },
  { label: "Check Post-UTME dates", href: "/tools/post-utme-deadlines" },
  { label: "Find my take-home pay", href: "/tools/salary-calculator" },
  { label: "Work out my CGPA", href: "/tools/cgpa-calculator" },
  { label: "Plan my NYSC allowance", href: "/tools/nysc-calculator" },
];

const faqs = [
  { q: "Are these calculators free?", a: "Yes. Every tool on Numvera Naija is free to use." },
  { q: "Do I need an account?", a: "No. Everything runs in your browser without registration." },
  { q: "Is the salary calculator official tax advice?", a: "No. It is an educational estimate using a common PAYE structure. Confirm your exact figures with payroll or a tax professional." },
  { q: "Are the JAMB cut-off marks official?", a: "School cut-offs and course targets on this site are planning guides. Always confirm on the school portal and JAMB CAPS before you decide." },
  { q: "Are my numbers saved?", a: "Not on our servers. You can copy or share a result from each tool." },
];

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteConfig.name,
    url: siteConfig.url,
    email: siteConfig.email,
    logo: `${siteConfig.url}/icon.svg`,
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteConfig.name,
    url: siteConfig.url,
    inLanguage: "en-NG",
    description: "Free calculators and guides for Nigerian students and workers.",
  },
];

export default async function Home() {
  const [posts, guides] = await Promise.all([
    getPublishedPosts({ limit: 3 }),
    getPublishedPosts({ postType: "guide", limit: 4 }),
  ]);
  const popular = POPULAR.map((s) => tools.find((t) => t.slug === s)).filter((t): t is NonNullable<typeof t> => Boolean(t));
  const searchTools = tools.map(({ slug, name, description, category, href }) => ({ slug, name, description, category, href }));

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero */}
      <section className="hero-band relative py-14 sm:py-20">
        <div className="container relative z-10 grid items-center gap-12 lg:grid-cols-[1.15fr_.85fr]">
          <div>
            <div className="badge-gold mb-5">Built for Nigeria. Free forever</div>
            <h1 className="max-w-3xl text-4xl font-extrabold tracking-[-.045em] text-white sm:text-5xl lg:text-6xl">
              Free calculators and guides for Nigerian students and workers
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-white/80">
              JAMB aggregate, Post-UTME dates, salary and PAYE, CGPA and NYSC. Clear numbers, explained in plain English.
            </p>

            <div className="mt-7"><ToolSearch tools={searchTools} /></div>

            <div className="mt-5 flex flex-wrap gap-2" aria-label="Quick starts">
              {INTENTS.map((i) => (
                <Link key={i.href} href={i.href} className="rounded-full border border-white/30 bg-white/10 px-4 py-2 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20">
                  {i.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="hidden lg:block">
            <div className="card p-7 text-[#0f1a14] shadow-lg">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-600">{tools.length} tools</span>
                <CheckCircle2 className="text-brand-600" size={22} aria-hidden />
              </div>
              <h2 className="mt-6 text-2xl font-extrabold text-[#0f1a14]">Nigeria first, not generic.</h2>
              <p className="mt-3 leading-7 text-[#5c6b62]">
                PAYE bands, CGPA class of degree, NYSC budgeting and inter-city fuel estimates designed around how people here actually calculate.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-[#0f1a14]">
                {["No account required", "Runs in your browser", "Share or copy results", "Guides that explain the numbers"].map((x) => (
                  <li key={x} className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="shrink-0 text-brand-600" aria-hidden />
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Popular tools */}
      <section id="popular" className="section">
        <div className="container">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-extrabold">Most-used tools</h2>
              <p className="mt-2 muted">Start here, or browse all {tools.length}.</p>
            </div>
            <Link href="/tools" className="inline-flex items-center gap-1 text-sm font-bold text-brand-600">
              All tools <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {popular.map((t) => <ToolCard key={t.slug} tool={t} />)}
          </div>
        </div>
      </section>

      {/* Latest updates (hidden until the first post is published) */}
      {posts.length > 0 && (
        <section className="section section-alt">
          <div className="container">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-extrabold">Latest updates</h2>
                <p className="mt-2 muted">Admission news, money tips and how-tos.</p>
              </div>
              <Link href="/blog" className="inline-flex items-center gap-1 text-sm font-bold text-brand-600">
                All posts <ArrowRight size={15} aria-hidden />
              </Link>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((p) => <PostCard key={p.id} post={p} />)}
            </div>
          </div>
        </section>
      )}

      {/* Guides (hidden until guides exist) */}
      {guides.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-extrabold">Guides behind the numbers</h2>
                <p className="mt-2 muted">Short explanations so you understand your result, not just see it.</p>
              </div>
              <Link href="/guides" className="inline-flex items-center gap-1 text-sm font-bold text-brand-600">
                All guides <ArrowRight size={15} aria-hidden />
              </Link>
            </div>
            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {guides.map((g) => (
                <Link href={`/blog/${g.slug}`} className="card p-5 transition hover:-translate-y-1" key={g.id}>
                  <h3 className="font-bold">{g.title}</h3>
                  {g.excerpt && <p className="mt-2 text-sm muted">{g.excerpt}</p>}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Alerts */}
      <section className="section section-alt">
        <div className="container max-w-3xl">
          <AlertCapture context="JAMB and admission" />
        </div>
      </section>

      {/* Why */}
      <section className="section">
        <div className="container">
          <h2 className="text-3xl font-extrabold">Why Numvera Naija</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              { icon: Zap, title: "Fast and local", body: "Tools tuned for Nigerian salary, school and travel contexts, not copy-paste global calculators." },
              { icon: Shield, title: "Private by design", body: "Calculations stay in your browser. No account, no stored results on our servers." },
              { icon: Smartphone, title: "Works on your phone", body: "A clean mobile layout so you can check numbers on the go." },
            ].map((x) => (
              <div className="card p-6" key={x.title}>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <x.icon size={20} aria-hidden />
                </div>
                <h3 className="mt-5 font-bold">{x.title}</h3>
                <p className="mt-2 text-sm leading-6 muted">{x.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ (marked up as FAQPage) */}
      <section className="section section-alt">
        <div className="container max-w-3xl">
          <FaqBlock items={faqs} title="Frequently asked questions" />
        </div>
      </section>
    </main>
  );
}
