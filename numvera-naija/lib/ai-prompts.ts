import { tools } from "@/lib/tools";

export type AiAction = "outline" | "draft" | "section" | "continue" | "rewrite" | "seo";
export type Tone = "simple" | "friendly" | "formal";

export type AiRequest = {
  action: AiAction;
  title?: string;
  keyword?: string;
  notes?: string; // facts the editor has verified; the only specific facts the model may state
  tone?: Tone;
  words?: number;
  body?: string;
  selection?: string;
  instruction?: string;
};

export type SeoSuggestion = {
  seo_title: string;
  meta_description: string;
  excerpt: string;
  short_answer: string;
  slug: string;
  focus_keyword: string;
  tags: string[];
  faq: { q: string; a: string }[];
  related_tools: string[];
};

const MAX = { title: 200, keyword: 120, notes: 8000, body: 24000, selection: 8000, instruction: 600 };

export function clampRequest(raw: any): AiRequest {
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const actions: AiAction[] = ["outline", "draft", "section", "continue", "rewrite", "seo"];
  const action = actions.includes(raw?.action) ? (raw.action as AiAction) : "outline";
  const tone: Tone = ["simple", "friendly", "formal"].includes(raw?.tone) ? raw.tone : "simple";
  const words = Math.min(2500, Math.max(150, Number(raw?.words) || 1000));
  return {
    action,
    tone,
    words,
    title: s(raw?.title, MAX.title),
    keyword: s(raw?.keyword, MAX.keyword),
    notes: s(raw?.notes, MAX.notes),
    body: s(raw?.body, MAX.body),
    selection: s(raw?.selection, MAX.selection),
    instruction: s(raw?.instruction, MAX.instruction),
  };
}

const TOOL_LIST = tools.map((t) => `- ${t.name} (${t.href}): ${t.description}`).join("\n");
const TOOL_SLUGS = tools.map((t) => t.slug);

const TONE: Record<Tone, string> = {
  simple: "Plain, simple English that a secondary-school leaver can follow on a phone. Short sentences.",
  friendly: "Warm and encouraging, like a knowledgeable older sibling. Still simple English.",
  formal: "Professional and precise, suitable for parents and working adults. Still easy to read.",
};

function system(req: AiRequest, json = false): string {
  return [
    "You are the editorial assistant for Numvera Naija, a free Nigerian website with calculators for JAMB/UTME, Post-UTME, WAEC/NECO, CGPA, PAYE and salary, NYSC, loans and fuel costs. Readers are Nigerian students, parents and workers, mostly on mobile phones.",
    "",
    "Rules you must follow:",
    "- Accuracy matters more than anything. Never invent statistics, cut-off marks, dates, fees, tax rates, laws, names or quotes. State only facts that appear in SOURCE NOTES or that are stable, widely known general knowledge.",
    "- If a specific figure, date or rule is needed and it is not in SOURCE NOTES, write [VERIFY: what must be checked] in its place instead of guessing.",
    "- Do not cite or name sources you cannot confirm. Do not claim endorsement by JAMB, the tax authority, NYSC or any institution.",
    "- Use Nigerian context: naira (₦), JAMB CAPS, Nigerian universities and institutions.",
    `- Style: ${TONE[req.tone ?? "simple"]}`,
    "- Avoid filler such as \"in today's fast-paced world\" and avoid closing paragraphs that only repeat the post.",
    json
      ? "- Reply with a single JSON object and nothing else."
      : [
          "- Reply in Markdown only, with no preamble and no commentary about what you did.",
          "- Never use an H1 (#); the title is added separately. Use ## for main sections and ### for subsections.",
          "- Paragraphs of 2 to 4 sentences. Use lists or tables only where they help the reader.",
          "- Where natural, answer the question directly in the first sentence of a section. Phrase headings as the question a reader would search when that reads naturally.",
          "- Link to the site's own tools with Markdown links, using the exact paths below, at most once per tool and only when genuinely useful.",
          "- Do not add an FAQ section; FAQs are managed separately.",
        ].join("\n"),
    "",
    "SITE TOOLS:",
    TOOL_LIST,
  ].join("\n");
}

function notesBlock(req: AiRequest): string {
  return req.notes?.trim()
    ? `SOURCE NOTES (verified by the editor; the only specific facts you may state):\n${req.notes.trim()}\n\n`
    : "SOURCE NOTES: none provided. Use [VERIFY: ...] for any specific figure or date.\n\n";
}

function head(req: AiRequest): string {
  return `Working title: ${req.title || "(not set)"}\nFocus keyword: ${req.keyword || "(not set)"}\n\n`;
}

export type ChatMessage = { role: "system" | "user"; content: string };

export function buildMessages(req: AiRequest): { messages: ChatMessage[]; json: boolean; maxTokens: number } {
  const body = req.body ?? "";
  switch (req.action) {
    case "outline":
      return {
        json: false,
        maxTokens: 6000,
        messages: [
          { role: "system", content: system(req) },
          {
            role: "user",
            content:
              head(req) + notesBlock(req) +
              "Create an outline for this blog post. Use ## and ### headings, each followed by 1 or 2 bullet notes on what to cover and where a site tool fits. Do not write full paragraphs. Order sections so the reader's main question is answered early.",
          },
        ],
      };
    case "draft":
      return {
        json: false,
        maxTokens: 16000,
        messages: [
          { role: "system", content: system(req) },
          {
            role: "user",
            content:
              head(req) + notesBlock(req) +
              `Write the full article body, about ${req.words} words. Begin with a short paragraph that directly answers the main question (no heading before it). ` +
              (body.trim() ? `Follow this outline and keep its order:\n\n${body}` : "Choose a sensible structure."),
          },
        ],
      };
    case "section":
      return {
        json: false,
        maxTokens: 6000,
        messages: [
          { role: "system", content: system(req) },
          {
            role: "user",
            content:
              head(req) + notesBlock(req) +
              `Existing article so far (for context; do not repeat it):\n"""\n${body.slice(-8000)}\n"""\n\nWrite this section and return only the section's Markdown: ${req.instruction || "the next logical section"}`,
          },
        ],
      };
    case "continue":
      return {
        json: false,
        maxTokens: 6000,
        messages: [
          { role: "system", content: system(req) },
          {
            role: "user",
            content:
              head(req) + notesBlock(req) +
              `Here is the article so far:\n"""\n${body.slice(-9000)}\n"""\n\nContinue from exactly where it stops, matching its style, for about ${Math.min(req.words ?? 300, 600)} words. Return only the new text and do not repeat any existing text.`,
          },
        ],
      };
    case "rewrite":
      return {
        json: false,
        maxTokens: 6000,
        messages: [
          { role: "system", content: system(req) },
          {
            role: "user",
            content:
              notesBlock(req) +
              `Instruction: ${req.instruction || "Improve clarity."}\n\nRewrite the SELECTED TEXT below following the instruction. Keep the Markdown syntax and every link. Do not add new facts. Return only the rewritten text.\n\nSELECTED TEXT:\n"""\n${req.selection}\n"""`,
          },
        ],
      };
    case "seo":
      return {
        json: true,
        maxTokens: 6000,
        messages: [
          { role: "system", content: system(req, true) },
          {
            role: "user",
            content:
              head(req) +
              `Using ONLY information in the article below, produce SEO fields as a JSON object with exactly these keys:\n` +
              `- seo_title: string, at most 60 characters, focus keyword near the start, no clickbait\n` +
              `- meta_description: string, 120 to 155 characters, says what the reader gets\n` +
              `- excerpt: string, 120 to 180 characters, for blog cards\n` +
              `- short_answer: string, 40 to 60 words, directly answers the post's main question, understandable on its own, does not say "this article"\n` +
              `- slug: string, lowercase words joined by hyphens, at most 6 words\n` +
              `- focus_keyword: string, the main phrase people would search\n` +
              `- tags: array of 3 to 6 short lowercase strings\n` +
              `- faq: array of 3 to 5 objects {"q": string, "a": string}; each answer 30 to 60 words, based only on the article\n` +
              `- related_tools: array of tool slugs chosen only from this list: ${TOOL_SLUGS.join(", ")}\n\n` +
              `ARTICLE:\n"""\n${body}\n"""`,
          },
        ],
      };
  }
}

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function parseSeo(content: string): SeoSuggestion | null {
  const cleaned = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  let raw: any;
  try {
    raw = JSON.parse(cleaned);
  } catch {
    return null;
  }
  const faq = Array.isArray(raw?.faq)
    ? raw.faq
        .map((f: any) => ({ q: str(f?.q, 200), a: str(f?.a, 600) }))
        .filter((f: { q: string; a: string }) => f.q && f.a)
        .slice(0, 6)
    : [];
  return {
    seo_title: str(raw?.seo_title, 80),
    meta_description: str(raw?.meta_description, 200),
    excerpt: str(raw?.excerpt, 240),
    short_answer: str(raw?.short_answer, 500),
    slug: str(raw?.slug, 80),
    focus_keyword: str(raw?.focus_keyword, 120),
    tags: Array.isArray(raw?.tags) ? raw.tags.map((t: unknown) => str(t, 40).toLowerCase()).filter(Boolean).slice(0, 8) : [],
    faq,
    related_tools: Array.isArray(raw?.related_tools) ? raw.related_tools.filter((s: unknown) => typeof s === "string" && TOOL_SLUGS.includes(s)) : [],
  };
}
