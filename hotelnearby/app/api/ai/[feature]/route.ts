import { NextResponse } from 'next/server';
import { runAI } from '@/lib/ai/client';
import { AI_PROMPTS } from '@/lib/ai/prompts';
import { isAIFeature, schemaForFeature } from '@/lib/ai/schemas';
import { createClient } from '@/lib/supabase/server';
import { hasSafeRequestOrigin } from '@/lib/security/origin';
export const runtime = 'nodejs';
export async function POST(request: Request, { params }: { params: Promise<{ feature: string }> }) {
 if (!hasSafeRequestOrigin(request, true)) return NextResponse.json({ ok: false, error: 'Cross-site request rejected.' }, { status: 403 });
 const { feature: rawFeature } = await params;
 if (!isAIFeature(rawFeature)) return NextResponse.json({ ok: false, error: 'This AI feature is not available.' }, { status: 404 });
 let body: unknown;
 try { body = await request.json(); } catch { return NextResponse.json({ ok: false, error: 'Please send valid JSON.' }, { status: 400 }); }
 const parsed = schemaForFeature(rawFeature).safeParse(body);
 if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Please check the content and try again.' }, { status: 400 });
 const supabase = await createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) return NextResponse.json({ ok: false, error: 'Please sign in to use AI assistance.' }, { status: 401 });
 const result = await runAI({ userId: user.id, feature: rawFeature, system: AI_PROMPTS[rawFeature], user: parsed.data.content });
 if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.code === 'unauthenticated' ? 401 : result.code === 'forbidden' ? 403 : result.code === 'invalid_input' ? 400 : result.code === 'rate_limited' ? 429 : 503 });
 return NextResponse.json({ ok: true, text: result.text }, { headers: { 'x-ai-uses-remaining': String(result.remaining), 'Cache-Control': 'no-store' } });
}
