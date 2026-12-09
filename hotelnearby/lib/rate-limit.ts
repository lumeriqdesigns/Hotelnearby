import 'server-only';

import { isIP } from 'node:net';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Build the database key. `identifier` must be an IP hash or `user:<user_id>`;
 * raw IP addresses are rejected to prevent accidental storage in rate_limits.
 */
export function formatRateLimitKey(scope: string, identifier: string): string {
  const safeScope = scope.trim();
  const safeIdentifier = identifier.trim();

  if (!/^[a-z][a-z0-9_-]*$/i.test(safeScope)) {
    throw new TypeError('Rate-limit scope must be a simple identifier.');
  }
  if (!safeIdentifier || isIP(safeIdentifier)) {
    throw new TypeError('Rate-limit identifier must be an IP hash or user:<user_id>, never a raw IP.');
  }
  if (safeIdentifier.startsWith('user:')) return `${safeScope}:${safeIdentifier}`;
  return `${safeScope}:${safeIdentifier}`;
}

/** Consume one hit using the service-role-only rate_limit_hit database function. */
export async function rateLimit(
  scope: string,
  identifier: string,
  windowSeconds: number,
  max: number,
): Promise<boolean> {
  if (!Number.isInteger(windowSeconds) || windowSeconds <= 0) {
    throw new TypeError('windowSeconds must be a positive integer.');
  }
  if (!Number.isInteger(max) || max <= 0) {
    throw new TypeError('max must be a positive integer.');
  }

  const key = formatRateLimitKey(scope, identifier);
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc('rate_limit_hit', {
    p_key: key,
    p_window_seconds: windowSeconds,
    p_max: max,
  });

  // Fail closed if the limiter cannot be reached; public writes must not bypass it.
  if (error) return false;
  return data === true;
}
