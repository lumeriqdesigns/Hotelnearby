import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";

/** Returns the signed-in user and whether they are on the admin allowlist. Redirects to login if signed out. */
export async function requireUser() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data } = await supabase.rpc("is_admin");
  return { supabase, user, isAdmin: data === true };
}
