import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { createRecoveryCookieValue, RECOVERY_COOKIE, recoveryCookieOptions } from '@/lib/auth/recovery';
import { safeNextPath, type Role } from '@/lib/auth/redirects';
import { createClient } from '@/lib/supabase/server';
import { getClientIp, ipHash } from '@/lib/privacy';
import { rateLimit } from '@/lib/rate-limit';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';

function expiredLink(request: NextRequest) {
  const response = NextResponse.redirect(new URL('/auth/link-expired', request.url));
  response.cookies.set(RECOVERY_COOKIE, '', { ...recoveryCookieOptions, maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request.headers);
  if (!ip || !(await rateLimit('auth-callback', ipHash(ip), RATE_LIMIT_POLICY.authCallback.windowSeconds, RATE_LIMIT_POLICY.authCallback.max))) {
    return NextResponse.json({ error: 'Too many authentication attempts. Please wait and try again.' }, { status: 429, headers: { 'Retry-After': '60' } });
  }
  try {
    const code = request.nextUrl.searchParams.get('code');
    const type = request.nextUrl.searchParams.get('type');
    const requestedNext = request.nextUrl.searchParams.get('next');
    if (!code) return expiredLink(request);

    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return expiredLink(request);

    const { data: { user } } = await supabase.auth.getUser();
    const { data: { session } } = await supabase.auth.getSession();
    if (!user || !session || session.user.id !== user.id) return expiredLink(request);

    const { data: profile } = await supabase.from('profiles').select('role, status').eq('id', user.id).maybeSingle();
    if (!profile || profile.status !== 'active') {
      await supabase.auth.signOut();
      return NextResponse.redirect(new URL('/login?reason=inactive', request.url));
    }

    const recoverySentAt = (user as typeof user & { recovery_sent_at?: string }).recovery_sent_at;
    const recoveryAge = recoverySentAt ? Date.now() - Date.parse(recoverySentAt) : Number.POSITIVE_INFINITY;
    const isRecovery = type === 'recovery'
      && requestedNext === '/reset-password'
      && Number.isFinite(recoveryAge)
      && recoveryAge >= -30_000
      && recoveryAge <= 60 * 60 * 1000
      && Boolean(session.access_token);

    if ((type === 'recovery' || requestedNext === '/reset-password') && !isRecovery) {
      await supabase.auth.signOut();
      return expiredLink(request);
    }

    const destination = isRecovery ? '/reset-password' : safeNextPath(requestedNext, profile.role as Role);
    const response = NextResponse.redirect(new URL(destination, request.url));
    if (isRecovery) {
      response.cookies.set(RECOVERY_COOKIE, createRecoveryCookieValue(user.id, session.access_token), recoveryCookieOptions);
    } else {
      response.cookies.set(RECOVERY_COOKIE, '', { ...recoveryCookieOptions, maxAge: 0 });
    }
    return response;
  } catch {
    return expiredLink(request);
  }
}
