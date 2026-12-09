// Next.js 16 renamed this convention. If your project is on Next.js 16 or newer, rename this file to
// proxy.ts and rename the exported function from `middleware` to `proxy`. The code stays the same.
import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { HIDDEN_LOGIN_PATH } from '@/lib/auth/redirects';

function redirectTo(request: NextRequest, path: string, carry?: NextResponse, query?: Record<string, string>) {
  const url = request.nextUrl.clone();
  url.pathname = path;
  url.search = '';
  Object.entries(query ?? {}).forEach(([key, value]) => url.searchParams.set(key, value));
  const response = NextResponse.redirect(url);
  // Keep any refreshed or cleared session cookies.
  carry?.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Guessable admin-login URLs: everyone goes to the one normal login page.
  if (HIDDEN_LOGIN_PATH.test(pathname)) {
    return redirectTo(request, '/login');
  }

  const isAdminArea = pathname === '/admin' || pathname.startsWith('/admin/');
  const isProviderArea = pathname === '/provider' || pathname.startsWith('/provider/');
  const isAuthPage = /^\/(login|register|forgot-password|reset-password)(\/|$)/.test(pathname);

  // Public pages (home, hotels, blog...) never wait on the auth server.
  if (!isAdminArea && !isProviderArea && !isAuthPage) {
    return NextResponse.next();
  }

  const { supabase, user, getResponse } = await updateSession(request);

  if (!isAdminArea && !isProviderArea) {
    return getResponse(); // auth pages: the page itself decides where signed-in users go
  }

  // 2. Not signed in.
  if (!user) {
    // For /admin we do not reveal that the area exists, so no ?next= is added.
    return redirectTo(request, '/login', getResponse(), isProviderArea ? { next: pathname + search } : undefined);
  }

  // 3. Signed in: check the role stored in the database (not anything the browser can edit).
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, status')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile || profile.status !== 'active') {
    await supabase.auth.signOut();
    return redirectTo(request, '/login', getResponse(), { reason: 'inactive' });
  }

  if (isAdminArea && profile.role !== 'admin') {
    return redirectTo(request, '/login', getResponse());
  }

  if (isProviderArea && profile.role === 'admin') {
    return redirectTo(request, '/admin', getResponse());
  }

  return getResponse();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)'],
};
