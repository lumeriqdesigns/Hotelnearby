import GithubSlugger from "github-slugger";

export type Faq = { q: string; a: string };
export type PostStatus = "draft" | "scheduled" | "published";
export type PostType = "article" | "guide" | "news";

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
};

export type Post = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  short_answer: string | null;
  body: string;
  cover_image_url: string | null;
  cover_image_alt: string | null;
  category_id: string | null;
  category: { id: string; slug: string; name: string } | null;
  tags: string[];
  post_type: PostType;
  status: PostStatus;
  published_at: string | null;
  seo_title: string | null;
  meta_description: string | null;
  focus_keyword: string | null;
  canonical_url: string | null;
  noindex: boolean;
  faq: Faq[];
  related_tools: string[];
  author_name: string;
  created_at: string;
  updated_at: string;
};

/** Shape the admin editor sends to the server. */
export type PostInput = {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  short_answer: string;
  body: string;
  cover_image_url: string;
  cover_image_alt: string;
  category_id: string | null;
  tags: string[];
  post_type: PostType;
  status: PostStatus;
  published_at: string | null;
  seo_title: string;
  meta_description: string;
  focus_keyword: string;
  canonical_url: string;
  noindex: boolean;
  faq: Faq[];
  related_tools: string[];
  author_name: string;
};

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function wordCount(markdown: string): number {
  const text = markdown.replace(/```[\s\S]*?```/g, " ").replace(/[#>*_`|\-\[\]\(\)!]/g, " ");
  return text.split(/\s+/).filter(Boolean).length;
}

export function readingTimeMinutes(markdown: string): number {
  return Math.max(1, Math.round(wordCount(markdown) / 200));
}

export type Heading = { id: string; text: string; level: 2 | 3 };

/** Headings for the table of contents. IDs match rehype-slug (both use github-slugger). */
export function extractHeadings(markdown: string): Heading[] {
  const slugger = new GithubSlugger();
  const out: Heading[] = [];
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const text = m[2].replace(/[*_`]/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    const id = slugger.slug(text);
    if (m[1].length === 2 || m[1].length === 3) out.push({ id, text, level: m[1].length as 2 | 3 });
  }
  return out;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
}
