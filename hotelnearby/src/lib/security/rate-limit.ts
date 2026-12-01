/**
 * Best-effort in-memory rate limiter for a single serverless isolate.
 * Not a global guarantee — pair with DB-side limits for abuse resistance.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function rateLimit(options: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const bucket = buckets.get(options.key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(options.key, { count: 1, resetAt: now + options.windowMs });
    // Opportunistic cleanup
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) {
        if (v.resetAt <= now) buckets.delete(k);
      }
    }
    return { allowed: true, remaining: options.limit - 1, retryAfterSec: 0 };
  }

  if (bucket.count >= options.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  bucket.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, options.limit - bucket.count),
    retryAfterSec: 0,
  };
}

/** Stable non-identifying client key from request headers. */
export function clientRateKey(request: Request, suffix: string): string {
  const fwd = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const realIp = request.headers.get("x-real-ip")?.trim() ?? "";
  const ip = fwd || realIp || "unknown";
  const ua = request.headers.get("user-agent")?.slice(0, 80) ?? "";
  return `${suffix}:${ip}:${hashQuick(ua)}`;
}

function hashQuick(value: string): string {
  let h = 0;
  for (let i = 0; i < value.length; i += 1) h = (Math.imul(31, h) + value.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

export function sessionHashFromRequest(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const ua = request.headers.get("user-agent") ?? "";
  const accept = request.headers.get("accept-language") ?? "";
  // Short rotating-ish hash material — not stored as PII; used only for spam buckets
  return hashQuick(`${fwd}|${ua}|${accept}`).padStart(8, "0");
}

export function deviceClassFromRequest(request: Request): "mobile" | "tablet" | "desktop" | "bot" | "unknown" {
  const ua = (request.headers.get("user-agent") ?? "").toLowerCase();
  if (!ua) return "unknown";
  if (/bot|crawler|spider|slurp|facebookexternalhit|preview/.test(ua)) return "bot";
  if (/ipad|tablet|kindle|playbook|silk/.test(ua)) return "tablet";
  if (/mobile|iphone|android.+mobile|windows phone/.test(ua)) return "mobile";
  return "desktop";
}

export function referrerHost(request: Request): string | null {
  try {
    const ref = request.headers.get("referer") ?? request.headers.get("referrer");
    if (!ref) return null;
    return new URL(ref).host.slice(0, 120);
  } catch {
    return null;
  }
}
