import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site";

/**
 * Crawlers we explicitly welcome so search and AI assistants can read and cite the site.
 * To opt out of one (for example AI training crawlers), delete its name from the list.
 */
const AI_CRAWLERS = [
  "GPTBot", // OpenAI training
  "OAI-SearchBot", // ChatGPT search results
  "ChatGPT-User", // ChatGPT fetching a page for a user
  "ClaudeBot", // Anthropic training
  "Claude-SearchBot", // Claude search results
  "Claude-User", // Claude fetching a page for a user
  "PerplexityBot", // Perplexity search index
  "Perplexity-User", // Perplexity fetching a page for a user
  "Google-Extended", // Gemini / Vertex AI training and grounding
  "Applebot-Extended", // Apple Intelligence
  "CCBot", // Common Crawl
];

const PRIVATE = ["/admin", "/api/"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      ...AI_CRAWLERS.map((userAgent) => ({ userAgent, allow: "/", disallow: PRIVATE })),
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
