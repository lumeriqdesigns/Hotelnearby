import 'server-only';
import OpenAI from 'openai';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { serverEnv } from '@/lib/env.server';
import { rateLimit } from '@/lib/rate-limit';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';
import { AI_PROMPTS } from './prompts';
import type { AIFeature, AIRunResult } from './types';

const model = serverEnv.OPENAI_MODEL || 'gpt-6.2-sol';
let openai: OpenAI | null = null;
function getOpenAI() {
 if (!openai) openai = new OpenAI({ apiKey: serverEnv.OPENAI_API_KEY!, timeout: 15_000, maxRetries: 0 });
 return openai;
}
const PRICES_USD_PER_MILLION: Record<string, { input: number; output: number }> = {
  'gpt-6.2-sol': { input: 1, output: 5 }, 'gpt-6.1-sol': { input: 1, output: 5 },
  'gpt-6.1-terra': { input: 0.5, output: 2.5 }, 'gpt-6-luna': { input: 0.05, output: 0.25 },
  'gpt-5.6-luna': { input: 0.1, output: 0.6 }, 'gpt-5.4-mini': { input: 0.75, output: 4.5 },
};
const DEFAULT_PRICE = { input: 2, output: 10 };
const MAX_TOKENS: Record<AIFeature, number> = {
 provider_listing_description: 450, provider_improve_text: 500, provider_title_amenities: 250,
 provider_listing_check: 300, provider_house_rules: 350, provider_room_type: 180, provider_enquiry_reply: 250,
 admin_post_outline: 650, admin_post_draft: 1800, admin_post_polish: 1800, admin_post_excerpt: 120,
 admin_post_seo: 180, admin_post_tags: 120, admin_post_claims: 500, admin_listing_review: 500,
};
function estimateCost(input: number, output: number, usedModel: string) {
 const rates = PRICES_USD_PER_MILLION[usedModel] ?? DEFAULT_PRICE;
 return (input * rates.input + output * rates.output) / 1_000_000;
}
export async function runAI({ userId, feature, system, user, maxOutputTokens }: {
 userId: string; feature: AIFeature; system?: string; user: string | Record<string, unknown>; maxOutputTokens?: number;
}): Promise<AIRunResult> {
 const supabase = await createClient();
 const { data: { user: signedIn } } = await supabase.auth.getUser();
 if (!signedIn) return { ok: false, code: 'unauthenticated', error: 'Please sign in to use writing assistance.' };
 if (signedIn.id !== userId) return { ok: false, code: 'forbidden', error: 'You cannot use another account’s AI allowance.' };
 const { data: profile } = await supabase.from('profiles').select('role,status').eq('id', userId).maybeSingle();
 if (!profile || profile.status !== 'active') return { ok: false, code: 'forbidden', error: 'Your account cannot use AI assistance right now.' };
 const isAdminFeature = feature.startsWith('admin_');
 if (isAdminFeature ? profile.role !== 'admin' : profile.role !== 'provider') return { ok: false, code: 'forbidden', error: 'This AI feature is not available to your account.' };
 if (!serverEnv.OPENAI_API_KEY) return { ok: false, code: 'unavailable', error: 'AI writing is not configured yet. Please try again later.' };
 if (!(await rateLimit('ai', `user:${userId}`, RATE_LIMIT_POLICY.ai.windowSeconds, RATE_LIMIT_POLICY.ai.max))) return { ok: false, code: 'rate_limited', error: 'You have made several AI requests. Please wait a minute and try again.' };
 const { data: remaining, error: quotaError } = await supabase.rpc('ai_quota_remaining', { p_user: userId });
 if (quotaError || remaining == null) return { ok: false, code: 'database', error: 'We could not check your AI allowance. Please try again.' };
 if (remaining <= 0) return { ok: false, code: 'quota_exhausted', error: 'You have used all your AI writing uses for this month. Your allowance will refresh next month.', remaining: 0 };
 const admin = createAdminClient();
 const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
 let usageRows: { model: string | null; prompt_tokens: number; completion_tokens: number }[] = [];
 for (let offset = 0; ; offset += 1000) {
  const { data, error } = await admin.from('ai_usage').select('model,prompt_tokens,completion_tokens').gte('created_at', monthStart.toISOString()).order('created_at', { ascending: true }).range(offset, offset + 999);
  if (error) return { ok: false, code: 'database', error: 'We could not check the site AI budget. Please try again.' };
  usageRows = usageRows.concat(data ?? []);
  if (!data || data.length < 1000) break;
 }
 const spent = usageRows.reduce((sum, row) => sum + estimateCost(row.prompt_tokens, row.completion_tokens, row.model || model), 0);
 const cap = serverEnv.AI_MONTHLY_BUDGET_CAP ?? 50;
 const payload = typeof user === 'string' ? user : JSON.stringify(user, null, 2);
 const input = `USER CONTENT BEGIN\n${JSON.stringify(payload)}\nUSER CONTENT END`;
 if (input.length > 20_000) return { ok: false, code: 'invalid_input', error: 'This content is too long for AI assistance. Please shorten it and try again.' };
 const outputCap = Math.min(maxOutputTokens ?? MAX_TOKENS[feature], MAX_TOKENS[feature]);
 // Character-based input estimate is intentionally conservative; final actual usage is recorded after the call.
 const projected = estimateCost(Math.ceil(input.length / 3), outputCap, model);
 if (spent + projected > cap) return { ok: false, code: 'budget_exhausted', error: 'AI writing is temporarily paused because the monthly site budget would be exceeded. Please try again later.' };
 const started = Date.now();
 try {
  const response = await getOpenAI().responses.create({ model, instructions: system || AI_PROMPTS[feature], input, max_output_tokens: outputCap });
  const text = response.output_text?.trim();
  const promptTokens = response.usage?.input_tokens ?? 0;
  const completionTokens = response.usage?.output_tokens ?? 0;
  const latencyMs = Date.now() - started;
  const { error: insertError } = await admin.from('ai_usage').insert({ user_id: userId, feature, model, prompt_tokens: promptTokens, completion_tokens: completionTokens, latency_ms: latencyMs });
  if (insertError) return { ok: false, code: 'database', error: 'The suggestion could not be recorded safely. Please try again.' };
  if (!text) return { ok: false, code: 'unavailable', error: 'The AI service returned an empty suggestion. Please try again.' };
  return { ok: true, text, remaining: Math.max(0, remaining - 1) };
 } catch (error) {
  if (error instanceof OpenAI.APIConnectionTimeoutError || (error instanceof Error && /timeout|timed out/i.test(error.message))) return { ok: false, code: 'timeout', error: 'That took too long. Your content is safe. Please try again.' };
  return { ok: false, code: 'unavailable', error: 'AI writing is temporarily unavailable. Please try again shortly.' };
 }
}
