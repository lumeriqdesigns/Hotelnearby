import Link from "next/link";
import { requirePlatformRoles } from "@/features/auth/authorization";

export const metadata = {
  title: "Administrator overview | Hotelnearby",
  robots: { index: false, follow: false },
};

function Metric({
  label,
  value,
  href,
  hint,
}: {
  label: string;
  value: number | null;
  href: string;
  hint?: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-xl border border-border bg-surface p-5 transition hover:border-primary/50"
    >
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl font-extrabold tabular-nums">
        {value === null ? "—" : value.toLocaleString("en-NG")}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        {value === null ? "Data unavailable" : hint ?? "Live database count"}
      </p>
    </Link>
  );
}

function moneyKobo(kobo: number | null) {
  if (kobo === null) return "—";
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(kobo / 100);
}

export default async function AdminOverviewPage() {
  const { supabase } = await requirePlatformRoles(["administrator"]);

  const overviewResult = await supabase.rpc("admin_platform_overview");
  const overview =
    !overviewResult.error && overviewResult.data && typeof overviewResult.data === "object"
      ? (overviewResult.data as Record<string, unknown>)
      : null;

  const num = (key: string): number | null => {
    if (!overview || overview.error) return null;
    const v = overview[key];
    return typeof v === "number" ? v : null;
  };

  const fallback = !overview
    ? await Promise.all([
        supabase.from("properties").select("id", { count: "exact", head: true }),
        supabase
          .from("properties")
          .select("id", { count: "exact", head: true })
          .eq("approval_status", "approved")
          .eq("is_active", true),
        supabase
          .from("properties")
          .select("id", { count: "exact", head: true })
          .eq("approval_status", "pending_review"),
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("role", "provider")
          .eq("account_status", "active"),
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("role", "visitor")
          .eq("account_status", "active"),
        supabase
          .from("admin_audit_logs")
          .select("id,action,target_type,target_id,created_at")
          .order("created_at", { ascending: false })
          .limit(8),
      ])
    : null;

  const totalProperties = num("total_properties") ?? (fallback?.[0].error ? null : fallback?.[0].count ?? null);
  const publishedProperties =
    num("published_properties") ?? (fallback?.[1].error ? null : fallback?.[1].count ?? null);
  const pendingApprovals = num("pending_approvals") ?? (fallback?.[2].error ? null : fallback?.[2].count ?? null);
  const registeredProviders =
    num("registered_providers") ?? (fallback?.[3].error ? null : fallback?.[3].count ?? null);
  const registeredVisitors =
    num("registered_visitors") ?? (fallback?.[4].error ? null : fallback?.[4].count ?? null);
  const activeSubscriptions = num("active_subscriptions");
  const revenueKobo = num("subscription_revenue_kobo");
  const paidPromotions = num("paid_promotions");
  const pendingVerification = num("pending_verification") ?? num("pending_verification_records");
  const engagement30d = num("engagement_events_30d");
  const enquiries30d = num("enquiries_30d");
  const openSupport = num("open_support_tickets");

  const { data: auditRows, error: auditError } = overview
    ? await supabase
        .from("admin_audit_logs")
        .select("id,action,target_type,target_id,created_at")
        .order("created_at", { ascending: false })
        .limit(8)
    : { data: (fallback?.[5] as any)?.data ?? null, error: (fallback?.[5] as any)?.error ?? null };

  return (
    <div className="space-y-7">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[.18em] text-accent-text">Control centre</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Platform overview</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Operational figures are read from Hotelnearby&apos;s database. A dash means the source is unavailable—not
          zero. Hotelnearby does not process guest accommodation payments.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Total properties" value={totalProperties} href="/admin/properties" />
        <Metric label="Published properties" value={publishedProperties} href="/admin/properties" />
        <Metric label="Pending approvals" value={pendingApprovals} href="/admin/properties" />
        <Metric label="Pending verification" value={pendingVerification} href="/admin/trust" />
        <Metric label="Registered providers" value={registeredProviders} href="/admin/organisations" />
        <Metric label="Registered visitors" value={registeredVisitors} href="/admin/users" />
        <Metric label="Active subscriptions" value={activeSubscriptions} href="/admin/billing" />
        <Metric
          label="Subscription revenue (₦)"
          value={revenueKobo === null ? null : Math.round(revenueKobo / 100)}
          href="/admin/billing"
          hint={revenueKobo === null ? undefined : moneyKobo(revenueKobo)}
        />
        <Metric label="Paid promotions" value={paidPromotions} href="/admin/promotions" />
        <Metric label="Engagement events (30d)" value={engagement30d} href="/admin/reports" />
        <Metric label="Enquiries (30d)" value={enquiries30d} href="/admin/properties" />
        <Metric label="Open support tickets" value={openSupport} href="/admin/support" />
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <article className="rounded-xl border border-border bg-surface p-5">
          <h2 className="font-extrabold">Administrator activity</h2>
          {auditError ? (
            <p className="mt-3 text-sm text-muted-foreground">Audit data unavailable.</p>
          ) : auditRows?.length ? (
            <ul className="mt-3 divide-y divide-border">
              {auditRows.map((item: any) => (
                <li key={item.id} className="py-2">
                  <p className="text-sm font-bold">{item.action}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.target_type} · {item.target_id ?? "—"} ·{" "}
                    {new Date(item.created_at).toLocaleString("en-NG")}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No administrator actions have been recorded yet.</p>
          )}
          <Link className="mt-3 inline-block text-sm font-bold text-accent-text underline" href="/admin/audit">
            Open audit log
          </Link>
        </article>

        <article className="rounded-xl border border-border bg-surface p-5">
          <h2 className="font-extrabold">Quick operations</h2>
          <ul className="mt-4 grid gap-2 text-sm">
            {([
              ["/admin/properties", "Review property submissions"],
              ["/admin/trust", "Verification & trust queue"],
              ["/admin/billing", "Billing & subscriptions"],
              ["/admin/promotions", "Promotional placements"],
              ["/admin/travel-journal", "Travel Journal CMS"],
              ["/admin/events", "Events moderation"],
              ["/admin/destinations", "Destinations"],
              ["/admin/settings", "Platform settings"],
              ["/admin/permissions", "Staff permissions"],
              ["/admin/support", "Support inbox"],
            ] as const).map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="font-bold text-accent-text underline">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">
            All mutations require an active administrator role and are audited where applicable.
          </p>
        </article>
      </section>
    </div>
  );
}
