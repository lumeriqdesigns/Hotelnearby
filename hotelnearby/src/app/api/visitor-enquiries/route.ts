import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ authenticated: false, enquiries: [] });
    }

    const { data, error } = await supabase
      .from("property_enquiries")
      .select(
        "id, property_id, sender_name, sender_contact, message, status, created_at, properties(name, slug)",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ error: "Could not load enquiries." }, { status: 500 });
    }

    return NextResponse.json({ authenticated: true, enquiries: data ?? [] });
  } catch {
    return NextResponse.json({ error: "Could not load enquiries." }, { status: 500 });
  }
}
