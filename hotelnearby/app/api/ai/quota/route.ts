import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
export const dynamic = 'force-dynamic';
export async function GET() {
 const supabase = await createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) return NextResponse.json({ ok: false, error: 'Please sign in.' }, { status: 401 });
 const { data: profile } = await supabase.from('profiles').select('status').eq('id', user.id).maybeSingle();
 if (!profile || profile.status !== 'active') return NextResponse.json({ ok: false, error: 'Your account cannot use AI assistance right now.' }, { status: 403 });
 const { data, error } = await supabase.rpc('ai_quota_remaining', { p_user: user.id });
 if (error || data == null) return NextResponse.json({ ok: false, error: 'Could not check your AI allowance.' }, { status: 503 });
 return NextResponse.json({ ok: true, remaining: data }, { headers: { 'Cache-Control': 'no-store' } });
}
