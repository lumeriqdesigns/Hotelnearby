"use server";

import { redirect } from "next/navigation";
import { requirePlatformRoles } from "@/features/auth/authorization";

const ALLOWED_KEYS = new Set([
  "support_whatsapp",
  "contact_email",
  "seo_defaults",
  "homepage",
  "subscription_settings",
  "tax_configuration",
  "notification_preferences",
]);

export async function updatePlatformSettingAction(formData: FormData) {
  const { supabase } = await requirePlatformRoles(["administrator"]);
  const key = String(formData.get("key") ?? "").trim();
  if (!ALLOWED_KEYS.has(key)) redirect("/admin/settings?error=key");

  let value: Record<string, unknown> = {};
  try {
    value = JSON.parse(String(formData.get("value_json") ?? "{}"));
  } catch {
    redirect("/admin/settings?error=json");
  }

  const description = String(formData.get("description") ?? "").trim() || null;
  const { error } = await supabase.rpc("set_platform_setting", {
    p_key: key,
    p_value: value,
    p_description: description,
  });
  if (error) redirect("/admin/settings?error=save");
  redirect("/admin/settings?saved=1");
}
