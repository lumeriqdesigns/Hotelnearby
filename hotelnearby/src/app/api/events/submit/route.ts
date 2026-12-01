import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env/public";

const schema = z.object({
  title: z.string().trim().min(3).max(160),
  eventType: z.enum([
    "concert",
    "festival",
    "conference",
    "exhibition",
    "sports",
    "trade_fair",
    "cultural",
    "community",
    "other",
  ]),
  cityName: z.string().trim().min(2).max(120),
  venueName: z.string().trim().max(160).optional().default(""),
  startsAt: z.string().min(8),
  endsAt: z.string().optional().nullable(),
  description: z.string().trim().min(40).max(3000),
  organiserName: z.string().trim().min(2).max(120),
  organiserContact: z.string().trim().min(5).max(180),
  officialWebsite: z.string().url().optional().or(z.literal("")),
  ticketUrl: z.string().url().optional().or(z.literal("")),
  submitterName: z.string().trim().min(2).max(120),
  submitterContact: z.string().trim().min(5).max(180),
  companyWebsite: z.string().optional().default(""), // honeypot
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid request." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: "Please check the required fields." }, { status: 400 });
  }
  if (parsed.data.companyWebsite?.trim()) {
    return NextResponse.json({ ok: true, message: "Thank you. Your event has been submitted for review." });
  }

  const env = getPublicEnv();
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    return NextResponse.json({ ok: false, message: "Submissions are temporarily unavailable." }, { status: 503 });
  }

  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const startsAt = new Date(parsed.data.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    return NextResponse.json({ ok: false, message: "Invalid start date." }, { status: 400 });
  }
  const endsAt = parsed.data.endsAt ? new Date(parsed.data.endsAt) : null;
  if (endsAt && Number.isNaN(endsAt.getTime())) {
    return NextResponse.json({ ok: false, message: "Invalid end date." }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("submit_public_event", {
    p_title: parsed.data.title,
    p_event_type: parsed.data.eventType,
    p_city_name: parsed.data.cityName,
    p_venue_name: parsed.data.venueName || null,
    p_starts_at: startsAt.toISOString(),
    p_ends_at: endsAt ? endsAt.toISOString() : null,
    p_description: parsed.data.description,
    p_organiser_name: parsed.data.organiserName,
    p_organiser_contact: parsed.data.organiserContact,
    p_official_website: parsed.data.officialWebsite || null,
    p_ticket_url: parsed.data.ticketUrl || null,
    p_submitter_name: parsed.data.submitterName,
    p_submitter_contact: parsed.data.submitterContact,
  });

  if (error || data !== true) {
    return NextResponse.json(
      { ok: false, message: error?.message || "We could not accept this submission right now." },
      { status: 400 },
    );
  }

  return NextResponse.json({
    ok: true,
    message: "Thank you. Your event has been submitted for review. Hotelnearby does not sell tickets.",
  });
}
