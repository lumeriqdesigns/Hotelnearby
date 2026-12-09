/** Reject cross-site browser writes. Server actions additionally use Next.js Origin/Host validation. */
export function hasSafeRequestOrigin(request: Request, requireOrigin = false): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return !requireOrigin && request.headers.get('sec-fetch-site') !== 'cross-site';
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}
