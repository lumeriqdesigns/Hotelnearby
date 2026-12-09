import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { buildMessages, clampRequest, parseSeo } from "@/lib/ai-prompts";

export const runtime = "nodejs";
export const maxDuration = 60;

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

// Best-effort limiter (per server instance): 40 requests per 10 minutes per user.
const hits = new Map<string, number[]>();
function limited(userId: string) {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  recent.push(now);
  hits.set(userId, recent);
  return recent.length > 40;
}

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

function openAiMessage(status: number, body: any): string {
  const detail: string = body?.error?.message ?? "";
  if (status === 401) return "OpenAI rejected the API key. Check OPENAI_API_KEY in your environment.";
  if (status === 429) return "OpenAI says the rate limit or credit balance has been reached. Check billing, then try again.";
  if (status === 404 || /model/i.test(detail))
    return `OpenAI could not use the model "${process.env.OPENAI_MODEL || "gpt-6.2-sol"}". Set OPENAI_MODEL to a model your account can use.`;
  return detail ? `OpenAI error: ${detail}` : "OpenAI returned an error. Try again.";
}

export async function POST(request: Request) {
  // 1. Only signed-in admins
  let userId: string;
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return fail("You are signed out. Sign in again.", 401);
    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (isAdmin !== true) return fail("This account is not allowed to use the assistant.", 403);
    userId = user.id;
  } catch {
    return fail("Supabase is not configured.", 503);
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return fail("Add OPENAI_API_KEY to your environment variables, then restart.", 503);
  if (limited(userId)) return fail("Too many AI requests in a short time. Wait a few minutes.", 429);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return fail("Invalid request.", 400);
  }
  const req = clampRequest(payload);

  if (req.action === "rewrite" && !req.selection?.trim()) return fail("Select some text in the editor first.", 400);
  if (["seo", "continue"].includes(req.action) && (req.body?.trim().length ?? 0) < 200)
    return fail("Write at least a few paragraphs first so the assistant has something to work from.", 400);
  if (["outline", "draft"].includes(req.action) && !req.title?.trim()) return fail("Add a working title first.", 400);

  const { messages, json, maxTokens } = buildMessages(req);
  const model = process.env.OPENAI_MODEL || "gpt-6.2-sol";

  const upstream = await fetch(OPENAI_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages,
      max_completion_tokens: maxTokens,
      ...(json ? { response_format: { type: "json_object" } } : { stream: true }),
    }),
  }).catch(() => null);

  if (!upstream) return fail("Could not reach OpenAI. Check your connection and try again.", 502);
  if (!upstream.ok) {
    const body = await upstream.json().catch(() => null);
    return fail(openAiMessage(upstream.status, body), 502);
  }

  // Structured result (SEO fields)
  if (json) {
    const data = await upstream.json().catch(() => null);
    const parsed = parseSeo(data?.choices?.[0]?.message?.content ?? "");
    if (!parsed) return fail("The assistant returned something unreadable. Try again.", 502);
    return NextResponse.json({ data: parsed });
  }

  // Streamed text (outline, draft, section, continue, rewrite)
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body!.getReader();
  const stream = new ReadableStream({
    async start(controller) {
      let buffer = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const t = line.trim();
            if (!t.startsWith("data:")) continue;
            const data = t.slice(5).trim();
            if (data === "[DONE]") continue;
            try {
              const delta = JSON.parse(data)?.choices?.[0]?.delta?.content;
              if (delta) controller.enqueue(encoder.encode(delta));
            } catch {
              /* ignore partial JSON */
            }
          }
        }
      } catch {
        /* client aborted or upstream dropped */
      }
      controller.close();
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
