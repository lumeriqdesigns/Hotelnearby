export type Role = 'admin' | 'provider';

export const homeForRole = (role: Role): string => (role === 'admin' ? '/admin' : '/provider');

/**
 * Alternate "admin login" URLs do not exist. Anyone who types one is sent to the normal /login.
 * (Real protection is the role check plus Row Level Security; this only removes the guessable doors.)
 */
export const HIDDEN_LOGIN_PATH =
  /^\/(?:admin[-_/]?(?:login|signin|sign-in|auth)|login\/admin|administrator|sign-?in|wp-admin|wp-login(?:\.php)?)\/?$/i;

/**
 * Only allow same-site relative paths, never loop back to auth pages,
 * and never send a provider to /admin (or an admin to /provider).
 */
export function safeNextPath(next: string | null | undefined, role: Role): string {
  const fallback = homeForRole(role);
  if (!next) return fallback;
  if (!next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return fallback;
  let decoded = next;
  try { decoded = decodeURIComponent(next); } catch { return fallback; }
  if (decoded.startsWith('//') || decoded.includes('\\') || /%2f|%5c/i.test(next) || /%2f|%5c/i.test(decoded) || /[\u0000-\u001f\u007f]/.test(decoded)) return fallback;
  try {
    const twiceDecoded = decodeURIComponent(decoded);
    if (twiceDecoded.startsWith('//') || twiceDecoded.includes('\\') || /%2f|%5c/i.test(twiceDecoded)) return fallback;
  } catch { return fallback; }
  const pathOnly = decoded.split(/[?#]/, 1)[0];
  if (/^\/(login|register|forgot-password|reset-password)(\/|$)/.test(pathOnly) || HIDDEN_LOGIN_PATH.test(pathOnly)) return fallback;
  if (role === 'provider' && /^\/admin(\/|\?|$)/.test(decoded)) return fallback;
  if (role === 'admin' && /^\/provider(\/|\?|$)/.test(decoded)) return fallback;
  return next;
}
