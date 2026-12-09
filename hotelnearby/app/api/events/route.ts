import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { headers } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { getClientIp, ipHash, visitorKey } from '@/lib/privacy';
import { rateLimit } from '@/lib/rate-limit';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';
import { hasSafeRequestOrigin } from '@/lib/security/origin';
import { readBoundedJson } from '@/lib/security/request-body';

const schema = z.object({ listing_id: z.string().uuid(), type: z.enum(['view', 'call', 'whatsapp', 'share']) });

export async function POST(request: Request) {
  if (!hasSafeRequestOrigin(request)) return NextResponse.json({ ok: false, error: 'Cross-site request rejected.' }, { status: 403 });
  const body = await readBoundedJson(request, 2_048);
  if (!body.ok && body.reason === 'too_large') return NextResponse.json({ ok: false }, { status: 413 });
  const parsed = schema.safeParse(body.ok ? body.value : null);
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });

  const h = await headers();
  const userAgent = h.get('user-agent') || '';
  if (/bot|crawler|spider|slurp|headless|preview/i.test(userAgent)) return NextResponse.json({ ok: true, skipped: true });

  const ip = getClientIp(h);
  if (!ip || !(await rateLimit('events', ipHash(ip), RATE_LIMIT_POLICY.events.windowSeconds, RATE_LIMIT_POLICY.events.max))) return NextResponse.json({ ok: false }, { status: 429 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const admin = createAdminClient();
  const { data: listing } = await admin.from('listings').select('id,provider_id,status,is_paused').eq('id', parsed.data.listing_id).maybeSingle();
  if (!listing || listing.status !== 'approved' || listing.is_paused) return NextResponse.json({ ok: true, skipped: true });

  if (user) {
    if (user.id === listing.provider_id) return NextResponse.json({ ok: true, skipped: true });
    const { data: isAdmin } = await supabase.rpc('is_admin');
    if (isAdmin) return NextResponse.json({ ok: true, skipped: true });
  }
  const { data: access } = await admin.rpc('provider_has_active_access', { p_provider: listing.provider_id });
  if (access !== true) return NextResponse.json({ ok: true, skipped: true });
  if (user && !(await rateLimit('events', `user:${user.id}`, RATE_LIMIT_POLICY.events.windowSeconds, RATE_LIMIT_POLICY.events.max))) return NextResponse.json({ ok: false }, { status: 429 });

  const key = visitorKey(ip, userAgent);
  if (parsed.data.type === 'view') {
    const { error } = await admin.rpc('record_listing_view', { p_listing_id: listing.id, p_visitor_key: key });
    if (error) return NextResponse.json({ ok: false }, { status: 500 });
  } else {
    const { error } = await admin.from('listing_events').insert({ listing_id: listing.id, event_type: parsed.data.type, visitor_key: key });
    if (error) return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
