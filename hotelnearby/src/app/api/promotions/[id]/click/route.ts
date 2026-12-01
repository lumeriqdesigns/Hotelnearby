import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

import { getPublicEnv } from "@/lib/env/public";
import {
  clientRateKey,
  deviceClassFromRequest,
  rateLimit,
  referrerHost,
  sessionHashFromRequest,
} from "@/lib/security/rate-limit";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Tracks a promotion click then redirects to the property page.
 * Does not use the service-role key. Failures still redirect safely when possible.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const searchFallback = new URL("/search", request.url);

  if (!UUID_RE.test(id)) {
    return NextResponse.redirect(searchFallback);
  }

  const limited = rateLimit({
    key: clientRateKey(request, "promo-click"),
    limit: 30,
    windowMs: 60_000,
  });
  if (!limited.allowed) {
    // Still allow navigation; do not record the event
    return NextResponse.redirect(searchFallback, 303);
  }

  const env = getPublicEnv();
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    return NextResponse.redirect(searchFallback);
  }

  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: redirectData } = await supabase.rpc("get_live_promotion_redirect", {
    p_promotion_id: id,
  });

  const payload = redirectData as { ok?: boolean; slug?: string; promotion_id?: string } | null;
  if (!payload?.ok || !payload.slug) {
    return NextResponse.redirect(searchFallback);
  }

  // Best-effort analytics; redirect regardless of insert outcome
  await supabase.rpc("record_promotion_analytics_event", {
    p_promotion_id: payload.promotion_id ?? id,
    p_event_type: "promotion.click",
    p_session_hash: sessionHashFromRequest(request),
    p_referrer_host: referrerHost(request),
    p_device_class: deviceClassFromRequest(request),
  });

  return NextResponse.redirect(new URL(`/properties/${payload.slug}`, request.url), 303);
}
