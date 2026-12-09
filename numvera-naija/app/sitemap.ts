import type { MetadataRoute } from "next";
import { tools } from "@/lib/tools";
import { universities } from "@/lib/universities";
import { courses } from "@/lib/courses";
import { getCategories, getPublishedPosts } from "@/lib/blog";
import { siteConfig } from "@/lib/site";

const base = siteConfig.url;

// Rebuild the sitemap at most once an hour; publishing a post also refreshes it immediately.
export const revalidate = 3600;

const priorityUnis = [
  "unilag", "ui", "oau", "abu", "unn", "uniben", "unilorin", "uniport",
  "lasu", "unizik", "futa", "covenant", "babcock", "abuad",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const toolUrls = tools.map((t) => ({
    url: `${base}${t.href}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  const uniUrls = universities.map((u) => ({
    url: `${base}/tools/jamb-calculator/${u.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.75,
  }));

  const courseUrls: MetadataRoute.Sitemap = [];
  for (const slug of priorityUnis) {
    for (const c of courses) {
      courseUrls.push({
        url: `${base}/tools/jamb-calculator/${slug}/${c.slug}`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }
  }

  const staticPaths = [
    "/", "/tools", "/guides", "/blog", "/embed", "/about", "/contact",
    "/privacy-policy", "/terms",
  ].map((path) => ({
    url: `${base}${path === "/" ? "" : path}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: path === "/" ? 1 : 0.7,
  }));

  const [posts, categories] = await Promise.all([getPublishedPosts({ limit: 1000 }), getCategories()]);

  const postUrls: MetadataRoute.Sitemap = posts
    .filter((p) => !p.noindex)
    .map((p) => ({
      url: `${base}/blog/${p.slug}`,
      lastModified: new Date(p.updated_at),
      changeFrequency: "monthly",
      priority: 0.7,
    }));

  const categoryUrls: MetadataRoute.Sitemap = categories.map((c) => ({
    url: `${base}/blog/category/${c.slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  return [...staticPaths, ...postUrls, ...categoryUrls, ...toolUrls, ...uniUrls, ...courseUrls];
}
