import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env/public";

const bodySchema = z.object({
  propertyId: z.string().uuid(),
  eventType: z.enum([
    "view",
    "save",
    "unsave",
    "compare",
    "uncompare",
    "enquiry",
    "whatsapp_click",
    "phone_click",
    "share",
    "copy_link",
  ]),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const { propertyId, eventType, metadata } = parsed.data;

  // Prefer authenticated client so user_id is recorded when available
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { error } = await supabase.rpc("record_property_engagement", {
        p_property_id: propertyId,
        p_event_type: eventType,
        p_client_hash: null,
        p_metadata: metadata ?? {},
      });
      if (!error) return NextResponse.json({ ok: true });
    }
  } catch {
    // fall through to anon path
  }

  // Anonymous path
  const env = getPublicEnv();
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    return NextResponse.json({ ok: true }); // non-blocking
  }

  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Simple client hash from user-agent + accept-language for light rate limiting (no raw IP)
  const ua = request.headers.get("user-agent") ?? "";
  const lang = request.headers.get("accept-language") ?? "";
  const clientHash = Buffer.from(`${ua}|${lang}`).toString("base64url").slice(0, 64);

  await supabase.rpc("record_property_engagement", {
    p_property_id: propertyId,
    p_event_type: eventType,
    p_client_hash: clientHash,
    p_metadata: metadata ?? {},
  });

  return NextResponse.json({ ok: true });
}
