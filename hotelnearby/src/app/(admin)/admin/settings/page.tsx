import Link from "next/link";
import { requirePlatformRoles } from "@/features/auth/authorization";
import { updatePlatformSettingAction } from "./actions";

export const metadata = {
  title: "Platform settings | Hotelnearby",
  robots: { index: false, follow: false },
};

const SETTING_HELP: Record<string, string> = {
  support_whatsapp: "Public WhatsApp number for the floating support control (digits or +international).",
  contact_email: "Public contact email address.",
  seo_defaults: "Default title suffix and meta description for pages without specific SEO fields.",
  homepage: "Homepage hero title and subtitle (non-secret marketing copy).",
  subscription_settings: "Operational defaults such as trial_days and grace_days.",
  tax_configuration: "Display-only VAT label and percent for invoices (not a tax engine).",
  notification_preferences: "Flags for admin notification preferences. Actual email delivery depends on deployment mail config.",
};

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const params = await searchParams;
  const { supabase } = await requirePlatformRoles(["administrator"]);
  const { data: settings, error } = await supabase
    .from("platform_settings")
    .select("key,value,description,updated_at,updated_by")
    .order("key");

  return (
    <div className="space-y-7">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[.18em] text-accent-text">Operations</p>
        <h1 className="mt-2 text-3xl font-extrabold">Platform settings</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Non-secret operational configuration stored in the database. API keys, Paystack secrets and service-role
          credentials remain in environment variables and are never shown here.
        </p>
        {params.saved ? (
          <p className="mt-3 text-sm font-semibold text-emerald-700">Setting saved and audited.</p>
        ) : null}
        {params.error ? (
          <p className="mt-3 text-sm font-semibold text-red-700">Could not save setting ({params.error}).</p>
        ) : null}
      </div>

      {error ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
          Platform settings table is unavailable. Apply Stage 12 migration{" "}
          <code>202612010023_stage12_admin_control_centre.sql</code>.
        </p>
      ) : (
        <div className="grid gap-5">
          {(settings ?? []).map((setting) => (
            <article key={setting.key} className="rounded-xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-extrabold">{setting.key}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {SETTING_HELP[setting.key] ?? setting.description ?? "Platform setting"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Updated {new Date(setting.updated_at).toLocaleString("en-NG")}
                  </p>
                </div>
              </div>
              <form action={updatePlatformSettingAction} className="mt-4 grid gap-3">
                <input type="hidden" name="key" value={setting.key} />
                <label className="grid gap-1 text-sm font-semibold">
                  Value (JSON)
                  <textarea
                    name="value_json"
                    required
                    rows={4}
                    defaultValue={JSON.stringify(setting.value ?? {}, null, 2)}
                    className="rounded-lg border border-input-border bg-background px-3 py-2 font-mono text-sm"
                  />
                </label>
                <label className="grid gap-1 text-sm font-semibold">
                  Description
                  <input
                    name="description"
                    maxLength={500}
                    defaultValue={setting.description ?? ""}
                    className="min-h-10 rounded-lg border border-input-border bg-background px-3 text-sm"
                  />
                </label>
                <button
                  type="submit"
                  className="min-h-10 w-fit rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground"
                >
                  Save setting
                </button>
              </form>
            </article>
          ))}
          {!settings?.length ? (
            <p className="text-sm text-muted-foreground">No settings rows found. Seed data is created by the Stage 12 migration.</p>
          ) : null}
        </div>
      )}

      <div className="rounded-xl border border-border bg-surface-muted p-5 text-sm text-muted-foreground">
        <p className="font-bold text-foreground">Environment-only secrets</p>
        <p className="mt-2">
          Paystack keys, Supabase service role, SMTP credentials and cron secrets are configured in the deployment
          environment (e.g. Vercel). They are intentionally excluded from this control centre.
        </p>
        <Link href="/admin" className="mt-3 inline-block font-bold text-accent-text underline">
          ← Overview
        </Link>
      </div>
    </div>
  );
}
