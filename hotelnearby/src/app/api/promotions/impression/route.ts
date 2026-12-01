import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";

import { getPublicEnv } from "@/lib/env/public";
import {
  clientRateKey,
  deviceClassFromRequest,
  rateLimit,
  referrerHost,
  sessionHashFromRequest,
} from "@/lib/security/rate-limit";

const schema = z.object({
  promotionId: z.string().uuid(),
});

/**
 * Records a promotion impression without the service-role key.
 * Defence in depth: isolate rate limit + DB RPC validation/rate limit.
 */
export async function POST(request: Request) {
  const limited = rateLimit({
    key: clientRateKey(request, "promo-imp"),
    limit: 60,
    windowMs: 60_000,
  });
  if (!limited.allowed) {
    return NextResponse.json(
      { ok: false },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const env = getPublicEnv();
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.rpc("record_promotion_analytics_event", {
    p_promotion_id: parsed.data.promotionId,
    p_event_type: "promotion.impression",
    p_session_hash: sessionHashFromRequest(request),
    p_referrer_host: referrerHost(request),
    p_device_class: deviceClassFromRequest(request),
  });

  if (error) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  const ok = Boolean((data as { ok?: boolean } | null)?.ok);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
