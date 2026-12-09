import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { toResponseInputItems } from 'openai/lib/responses/ResponseInputItems';
import { serverEnv } from '@/lib/env.server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp, ipHash } from '@/lib/privacy';
import { rateLimit } from '@/lib/rate-limit';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';
import { chatRequestSchema } from '@/lib/chat/schemas';
import { CHAT_TOOLS, executeChatTool } from '@/lib/chat/tools';
import { HOTELNEARBY_CHAT_SYSTEM_PROMPT } from '@/lib/chat/prompt';
import { hasSafeRequestOrigin } from '@/lib/security/origin';
import { readBoundedJson } from '@/lib/security/request-body';

export const runtime = 'nodejs';
export const maxDuration = 45;
const SYSTEM = HOTELNEARBY_CHAT_SYSTEM_PROMPT;
const model = serverEnv.OPENAI_MODEL || 'gpt-6.2-sol';
let client: OpenAI | null = null;
function getOpenAI() { if (!serverEnv.OPENAI_API_KEY) throw new Error('Chat is not configured.'); if (!client) client = new OpenAI({ apiKey: serverEnv.OPENAI_API_KEY, timeout: 18_000, maxRetries: 0 }); return client; }

export async function POST(request: NextRequest) {
  if (!hasSafeRequestOrigin(request)) return NextResponse.json({ ok: false, error: 'Cross-site request rejected.' }, { status: 403 });
  const body = await readBoundedJson(request, 16_000);
  if (!body.ok && body.reason === 'too_large') return NextResponse.json({ ok: false, error: 'Your message is too large. Please shorten it and try again.' }, { status: 413 });
  const parsedBody = chatRequestSchema.safeParse(body.ok ? body.value : null);
  if (!parsedBody.success) return NextResponse.json({ ok: false, error: 'Please send up to 8 recent messages, with no message over 500 characters.' }, { status: 400 });
  const ip = getClientIp(request.headers);
  if (!ip) return NextResponse.json({ ok: false, error: 'We could not verify this request. Please try again.' }, { status: 400 });
  const hash = ipHash(ip);
  if (!(await rateLimit('chat', hash, RATE_LIMIT_POLICY.chat.windowSeconds, RATE_LIMIT_POLICY.chat.max))) return NextResponse.json({ ok: false, error: 'You have sent several messages. Please wait a little and try again.' }, { status: 429 });
  const messages = parsedBody.data.messages.slice(-8);
  const hasPriorAssistant = messages.slice(0, -1).some((message) => message.role === 'assistant');
  if (!hasPriorAssistant && !(await rateLimit('chat-first', hash, RATE_LIMIT_POLICY.chatFirst.windowSeconds, RATE_LIMIT_POLICY.chatFirst.max))) return NextResponse.json({ ok: false, error: 'Please wait a little before starting another chat.' }, { status: 429 });
  const admin = createAdminClient();
  const { error: countError } = await admin.rpc('record_chat_request');
  if (countError) return NextResponse.json({ ok: false, error: 'Chat is temporarily unavailable. Please try again.' }, { status: 503 });
  try {
    const openai = getOpenAI();
    let history: OpenAI.Responses.ResponseInput = messages.map((message) => ({ role: message.role, content: message.content }));
    let response = await openai.responses.create({ model, instructions: SYSTEM, input: history, tools: CHAT_TOOLS, tool_choice: 'auto', max_output_tokens: 550, store: false });
    let listingCards: Array<{ id: string; title: string; slug: string; town: string; type: string; price_from_naira: number | null; price_to_naira: number | null; amenities: string[]; cover_image_url: string | null }> = [];
    for (let round = 0; round < 3; round += 1) {
      if (response.status !== 'completed') throw new Error('The assistant response was incomplete.');
      const calls = response.output.filter((item): item is OpenAI.Responses.ResponseFunctionToolCall => item.type === 'function_call');
      if (!calls.length) break;
      const outputs = [];
      for (const call of calls) {
        if (call.name !== 'search_listings' && call.name !== 'get_site_info') throw new Error('Unexpected chat tool.');
        const result = await executeChatTool(call.name, call.arguments);
        if (call.name === 'search_listings' && result && typeof result === 'object' && 'found' in result) {
          const rows = (result as { found: Array<{ id:string;title:string;slug:string;town:string;type:string;price_from_naira:number|null;price_to_naira:number|null;amenities:string[];cover_image_url:string|null }> }).found;
          listingCards = rows.map((row) => ({ ...row, cover_image_url: row.cover_image_url }));
        }
        outputs.push({ type: 'function_call_output' as const, call_id: call.call_id, output: JSON.stringify(result) });
      }
      history = history.concat(toResponseInputItems(response.output), outputs);
      response = await openai.responses.create({ model, instructions: SYSTEM, input: history, tools: CHAT_TOOLS, tool_choice: 'auto', max_output_tokens: 550, store: false });
    }
    const answer = response.output_text?.trim();
    if (!answer) return NextResponse.json({ ok: false, error: 'I could not prepare an answer just now. Please try again.' }, { status: 502 });
    return NextResponse.json({ ok: true, text: answer.slice(0, 5000), listings: listingCards.slice(0, 5) });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const timeout = error instanceof OpenAI.APIConnectionTimeoutError || /timeout|timed out/i.test(message);
    return NextResponse.json({ ok: false, error: timeout ? 'That took too long. Please try again.' : 'The assistant is temporarily unavailable. Please try again.' }, { status: 503 });
  }
}
