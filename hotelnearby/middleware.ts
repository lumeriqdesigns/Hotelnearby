// Next.js 16 renamed this convention. If the project is upgraded, rename this file to proxy.ts.
import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { HIDDEN_LOGIN_PATH } from '@/lib/auth/redirects';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;
const supabaseOrigin = supabaseUrl ? `${supabaseUrl.protocol}//${supabaseUrl.host}` : 'https://*.supabase.co';
const supabaseSocket = supabaseUrl ? `${supabaseUrl.protocol === 'http:' ? 'ws:' : 'wss:'}//${supabaseUrl.host}` : 'wss://*.supabase.co';

function applySecurityHeaders(response: NextResponse, csp: string): NextResponse {
  // Nonce CSP is request-specific; the remaining static security headers are configured in next.config.ts.
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

function redirectTo(request: NextRequest, path: string, csp: string, carry?: NextResponse, query?: Record<string, string>) {
  const url = request.nextUrl.clone();
  url.pathname = path;
  url.search = '';
  Object.entries(query ?? {}).forEach(([key, value]) => url.searchParams.set(key, value));
  const response = NextResponse.redirect(url);
  carry?.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  return applySecurityHeaders(response, csp);
}

export async function middleware(request: NextRequest) {
  // Per-request nonce: Next.js reads the request CSP and attaches the nonce to its scripts.
  const nonce = btoa(crypto.randomUUID());
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabaseOrigin} https://images.unsplash.com`,
    "font-src 'self' data:",
    `connect-src 'self' ${supabaseOrigin} ${supabaseSocket} https://*.ingest.sentry.io https://*.sentry.io${process.env.NODE_ENV === 'development' ? ' ws://localhost:* wss://localhost:*' : ''}`,
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; ');
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  const requestWithNonce = new NextRequest(request, { headers: requestHeaders });
  const { pathname, search } = request.nextUrl;

  if (HIDDEN_LOGIN_PATH.test(pathname)) return redirectTo(request, '/login', csp);

  const isAdminArea = pathname === '/admin' || pathname.startsWith('/admin/');
  const isProviderArea = pathname === '/provider' || pathname.startsWith('/provider/');
  const isAuthPage = /^\/(login|register|forgot-password|reset-password)(\/|$)/.test(pathname);

  // Public pages do not wait on Supabase Auth, but still receive a nonce and security headers.
  if (!isAdminArea && !isProviderArea && !isAuthPage) {
    return applySecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), csp);
  }

  const { supabase, user, getResponse } = await updateSession(requestWithNonce);

  if (!isAdminArea && !isProviderArea) return applySecurityHeaders(getResponse(), csp);

  if (!user) {
    return redirectTo(request, '/login', csp, getResponse(), isProviderArea ? { next: pathname + search } : undefined);
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, status')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile || profile.status !== 'active') {
    await supabase.auth.signOut();
    return redirectTo(request, '/login', csp, getResponse(), { reason: 'inactive' });
  }
  if (isAdminArea && profile.role !== 'admin') return redirectTo(request, '/login', csp, getResponse());
  if (isProviderArea && profile.role === 'admin') return redirectTo(request, '/admin', csp, getResponse());

  return applySecurityHeaders(getResponse(), csp);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)'],
};
