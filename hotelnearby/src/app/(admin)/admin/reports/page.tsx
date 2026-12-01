import Link from "next/link";
import { requirePlatformRoles } from "@/features/auth/authorization";

export const metadata = {
  title: "Reports & analytics | Hotelnearby",
  robots: { index: false, follow: false },
};

export default async function AdminReportsPage() {
  const { supabase } = await requirePlatformRoles(["administrator"]);

  const [engagement, enquiries, views, saves, shares, topProperties] = await Promise.all([
    supabase
      .from("property_engagement_events")
      .select("id", { count: "exact", head: true })
      .gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString()),
    supabase
      .from("property_engagement_events")
      .select("id", { count: "exact", head: true })
      .eq("event_type", "enquiry")
      .gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString()),
    supabase
      .from("property_engagement_events")
      .select("id", { count: "exact", head: true })
      .eq("event_type", "view")
      .gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString()),
    supabase
      .from("property_engagement_events")
      .select("id", { count: "exact", head: true })
      .eq("event_type", "save")
      .gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString()),
    supabase
      .from("property_engagement_events")
      .select("id", { count: "exact", head: true })
      .in("event_type", ["share", "copy_link"])
      .gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString()),
    supabase
      .from("property_engagement_summary")
      .select("property_id,slug,name,views_30d,saves_30d,enquiries_30d,contact_clicks_30d,shares_30d")
      .order("views_30d", { ascending: false })
      .limit(15),
  ]);

  const card = (label: string, count: number | null) => (
    <div className="rounded-xl border border-border bg-surface p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl font-extrabold tabular-nums">
        {count === null ? "—" : count.toLocaleString("en-NG")}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">Last 30 days · live records</p>
    </div>
  );

  return (
    <div className="space-y-7">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[.18em] text-accent-text">Operations</p>
        <h1 className="mt-2 text-3xl font-extrabold">Reports & analytics</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Visitor engagement signals recorded by the platform. Missing tables show a dash rather than invented zeros.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {card("All engagement events", engagement.error ? null : engagement.count)}
        {card("Property views", views.error ? null : views.count)}
        {card("Saves", saves.error ? null : saves.count)}
        {card("Enquiries", enquiries.error ? null : enquiries.count)}
        {card("Shares / copy link", shares.error ? null : shares.count)}
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-extrabold">Most viewed properties (30 days)</h2>
        {topProperties.error ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Engagement summary unavailable. Ensure Stage 9 migration is applied.
          </p>
        ) : topProperties.data?.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="py-2 pr-3">Property</th>
                  <th className="py-2 pr-3">Views</th>
                  <th className="py-2 pr-3">Saves</th>
                  <th className="py-2 pr-3">Enquiries</th>
                  <th className="py-2 pr-3">Contact clicks</th>
                  <th className="py-2">Shares</th>
                </tr>
              </thead>
              <tbody>
                {topProperties.data.map((row) => (
                  <tr key={row.property_id} className="border-b border-border/60">
                    <td className="py-2 pr-3">
                      <Link href={`/properties/${row.slug}`} className="font-bold text-accent-text underline">
                        {row.name}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{row.views_30d}</td>
                    <td className="py-2 pr-3 tabular-nums">{row.saves_30d}</td>
                    <td className="py-2 pr-3 tabular-nums">{row.enquiries_30d}</td>
                    <td className="py-2 pr-3 tabular-nums">{row.contact_clicks_30d}</td>
                    <td className="py-2 tabular-nums">{row.shares_30d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">No engagement has been recorded yet.</p>
        )}
      </section>

      <Link href="/admin" className="text-sm font-bold text-accent-text underline">
        ← Overview
      </Link>
    </div>
  );
}
