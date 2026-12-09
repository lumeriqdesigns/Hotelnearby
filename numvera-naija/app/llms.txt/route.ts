import { tools } from "@/lib/tools";
import { getCategories, getPublishedPosts } from "@/lib/blog";
import { siteConfig } from "@/lib/site";

export const revalidate = 3600;

export async function GET() {
  const [all, categories] = await Promise.all([getPublishedPosts({ limit: 100 }), getCategories()]);
  const guides = all.filter((p) => p.post_type === "guide");
  const posts = all.filter((p) => p.post_type !== "guide");
  const u = siteConfig.url;

  const lines: string[] = [
    `# ${siteConfig.name}`,
    "",
    "> Free calculators and plain-English guides for Nigerian students and workers: JAMB aggregate and cut-offs, Post-UTME dates, salary and PAYE, CGPA, NYSC allowance, WAEC/NECO, fuel and loans. Results are planning estimates; school cut-offs and tax figures should be confirmed with official sources (JAMB CAPS, the school portal, the tax authority).",
    "",
    "## Calculators and tools",
    ...tools.map((t) => `- [${t.name}](${u}${t.href}): ${t.description}`),
  ];

  if (guides.length) {
    lines.push("", "## Guides", ...guides.map((p) => `- [${p.title}](${u}/blog/${p.slug}): ${p.short_answer || p.excerpt || ""}`.trimEnd()));
  }

  if (posts.length) {
    lines.push("", "## Blog posts", ...posts.map((p) => `- [${p.title}](${u}/blog/${p.slug}): ${p.short_answer || p.excerpt || ""}`.trimEnd()));
  }
  if (categories.length) {
    lines.push("", "## Blog categories", ...categories.map((c) => `- [${c.name}](${u}/blog/category/${c.slug})${c.description ? `: ${c.description}` : ""}`));
  }
  lines.push("", "## Optional", `- [Sitemap](${u}/sitemap.xml)`, `- [Blog RSS feed](${u}/blog/rss.xml)`, `- [Contact](${u}/contact)`, "");

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
