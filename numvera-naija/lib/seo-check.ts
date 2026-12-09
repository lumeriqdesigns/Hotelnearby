import { extractHeadings, slugify, wordCount } from "@/lib/blog-utils";

export type CheckStatus = "pass" | "warn" | "fail";
export type Check = { id: string; group: "search" | "ai"; label: string; status: CheckStatus; hint: string; weight: number };

export type SeoCheckInput = {
  title: string;
  slug: string;
  excerpt: string;
  short_answer: string;
  body: string;
  cover_image_url: string;
  cover_image_alt: string;
  category_id: string;
  seo_title: string;
  meta_description: string;
  focus_keyword: string;
  faq: { q: string; a: string }[];
  related_tools: string[];
};

function plain(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s*\|.*\|\s*$/gm, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_`>]/g, "")
    .replace(/^\s*[-\d.]+\s+/gm, "");
}

const range = (n: number, okMin: number, okMax: number, warnMin: number, warnMax: number): CheckStatus =>
  n >= okMin && n <= okMax ? "pass" : n >= warnMin && n <= warnMax ? "warn" : "fail";

export function runSeoChecks(i: SeoCheckInput): Check[] {
  const checks: Check[] = [];
  const add = (id: string, group: Check["group"], label: string, status: CheckStatus, hint: string, weight = 1) =>
    checks.push({ id, group, label, status, hint, weight });

  const kw = i.focus_keyword.trim().toLowerCase();
  const kwWords = kw.split(/\s+/).filter((w) => w.length > 2);
  const hasKw = (text: string) => kw.length > 0 && (text.toLowerCase().includes(kw) || (kwWords.length > 1 && kwWords.every((w) => text.toLowerCase().includes(w))));

  const title = (i.seo_title || i.title).trim();
  const desc = (i.meta_description || i.excerpt).trim();
  const text = plain(i.body);
  const words = wordCount(i.body);
  const headings = extractHeadings(i.body);
  const h2 = headings.filter((h) => h.level === 2);
  const first100 = text.split(/\s+/).slice(0, 100).join(" ");
  const internalLinks = (i.body.match(/\]\(\/[^)]*\)/g) ?? []).length;
  const externalLinks = (i.body.match(/\]\(https?:\/\/[^)]*\)/g) ?? []).length;
  const imgs = Array.from(i.body.matchAll(/!\[([^\]]*)\]\([^)]+\)/g));
  const badAlt = imgs.filter((m) => !m[1].trim() || /^describe this image$/i.test(m[1].trim())).length;
  const slugWords = i.slug.split("-").filter(Boolean).length;
  const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().split(/\s+/).length > 2);
  const avgSentence = sentences.length ? sentences.reduce((n, s) => n + s.trim().split(/\s+/).length, 0) / sentences.length : 0;
  const shortWords = wordCount(i.short_answer);

  /* ---------- Search basics ---------- */
  add("title-len", "search", "Title length", range(title.length, 30, 60, 20, 70),
    `${title.length} characters. Aim for 30 to 60 so it is not cut off in results.`, 2);
  add("desc-len", "search", "Meta description length", range(desc.length, 70, 160, 50, 175),
    `${desc.length} characters. Aim for 70 to 160 and say what the reader gets.`, 2);
  add("kw-set", "search", "Focus keyword chosen", kw ? "pass" : "fail", "Set the phrase people would search for.", 2);
  if (kw) {
    add("kw-title", "search", "Keyword in the title", hasKw(title) ? "pass" : "fail", "Put the focus keyword in the SEO title, ideally near the start.", 2);
    add("kw-intro", "search", "Keyword in the opening", hasKw(first100) || hasKw(i.short_answer) ? "pass" : "warn", "Use the keyword in the first paragraph or the short answer.");
    add("kw-slug", "search", "Keyword in the URL", hasKw(i.slug.replace(/-/g, " ")) ? "pass" : "warn", "Include the main words of the keyword in the slug.");
    add("kw-h2", "search", "Keyword in a heading", h2.some((h) => hasKw(h.text)) ? "pass" : "warn", "Use the keyword, or a close variation, in at least one H2.");
  }
  add("length", "search", "Article length", words >= 600 ? "pass" : words >= 300 ? "warn" : "fail",
    `${words} words. Most ranking how-to posts run 600 or more.`, 2);
  add("headings", "search", "Clear sections (H2 headings)", h2.length >= 3 ? "pass" : h2.length >= 1 ? "warn" : "fail",
    `${h2.length} H2 heading${h2.length === 1 ? "" : "s"}. Break the post into at least 3 sections.`);
  add("internal", "search", "Links to your own pages", internalLinks >= 2 ? "pass" : internalLinks === 1 ? "warn" : "fail",
    `${internalLinks} internal link${internalLinks === 1 ? "" : "s"} in the text. Link to the relevant calculators and related posts.`, 2);
  add("tools", "search", "Related tools selected", i.related_tools.length > 0 ? "pass" : "warn", "Pick related tools so readers move into your calculators.");
  add("slug", "search", "Short, readable URL", slugWords >= 2 && slugWords <= 6 && i.slug.length <= 60 ? "pass" : "warn", "Use 2 to 6 words, lowercase, no filler.");
  add("category", "search", "Category set", i.category_id ? "pass" : "warn", "Choose a category so the post appears on a category page.");
  add("cover", "search", "Cover image with alt text", i.cover_image_url ? (i.cover_image_alt.trim() ? "pass" : "fail") : "warn",
    i.cover_image_url ? "Add alt text describing the cover image." : "Add a cover image for cards and social sharing.");
  if (imgs.length > 0)
    add("img-alt", "search", "Image alt text in the article", badAlt === 0 ? "pass" : "fail",
      `${badAlt} image${badAlt === 1 ? "" : "s"} in the text without real alt text.`);
  if (avgSentence > 0)
    add("readability", "search", "Easy sentences", avgSentence <= 20 ? "pass" : avgSentence <= 26 ? "warn" : "fail",
      `Average sentence is ${Math.round(avgSentence)} words. Keep it under 20 for phone readers.`);

  /* ---------- AI and answer-engine visibility ---------- */
  add("short", "ai", "Short answer (40 to 60 words)", shortWords === 0 ? "fail" : range(shortWords, 40, 60, 25, 90),
    shortWords ? `${shortWords} words. AI tools quote a self-contained answer this size.` : "Add a direct answer that stands on its own.", 3);
  add("faq", "ai", "FAQ with 3 or more questions", i.faq.filter((f) => f.q.trim() && f.a.trim()).length >= 3 ? "pass" : i.faq.length > 0 ? "warn" : "fail",
    "Real questions with 30 to 60 word answers. They are marked up for Google and AI search.", 2);
  add("q-headings", "ai", "Question-style headings", headings.some((h) => h.text.trim().endsWith("?")) ? "pass" : "warn", "Phrase at least one heading as the question a reader would search.");
  add("structure", "ai", "A list or table", /^\s*([-*]|\d+\.)\s+/m.test(i.body) || /^\s*\|.*\|/m.test(i.body) ? "pass" : "warn", "Lists and tables are easy for AI tools to extract.");
  add("source", "ai", "Cites an official source", externalLinks >= 1 ? "pass" : "warn", "Link to JAMB, the tax authority, the school portal or another official page you used.", 2);
  if (words >= 50)
    add("verify", "ai", "No unchecked facts", /\[VERIFY/i.test(i.body) ? "fail" : "pass", "Resolve every [VERIFY] marker before publishing.", 3);

  return checks;
}

export function scoreChecks(checks: Check[]): number {
  const total = checks.reduce((n, c) => n + c.weight, 0);
  if (!total) return 0;
  const got = checks.reduce((n, c) => n + c.weight * (c.status === "pass" ? 1 : c.status === "warn" ? 0.5 : 0), 0);
  return Math.round((got / total) * 100);
}

export function scoreLabel(score: number): string {
  return score >= 85 ? "Strong" : score >= 65 ? "Good" : score >= 40 ? "Needs work" : "Weak";
}

export { slugify };
