import type { ReactNode } from "react";
import Link from "next/link";
import { requirePlatformRoles } from "@/features/auth/authorization";

const groups = [
  { title: "Platform", links: [["Overview", "/admin"], ["Users", "/admin/users"], ["Provider organisations", "/admin/organisations"], ["Property moderation", "/admin/properties"], ["Trust & safety", "/admin/trust"]] },
  { title: "Discovery & growth", links: [["Locations & destinations", "/admin/destinations"], ["Promotions", "/admin/promotions"], ["Nearby directory", "/admin/nearby-directory"]] },
  { title: "Business & content", links: [["Billing & subscriptions", "/admin/billing"], ["Refunds", "/admin/refunds"], ["Travel Journal", "/admin/travel-journal"], ["Events", "/admin/events"], ["Support", "/admin/support"]] },
  { title: "Operations", links: [["Reports & analytics", "/admin/reports"], ["AI usage", "/admin/ai-usage"], ["Audit logs", "/admin/audit"], ["Permissions", "/admin/permissions"], ["Platform settings", "/admin/settings"]] },
] as const;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { profile } = await requirePlatformRoles(["administrator", "editor_moderator"]);
  return <div className="min-h-screen bg-surface-muted/40">
    <header className="border-b border-border bg-surface px-5 py-4 sm:px-8">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4"><div><p className="text-xs font-extrabold uppercase tracking-[.18em] text-accent-text">Hotelnearby</p><p className="mt-1 text-lg font-extrabold">Administration</p></div><div className="text-right"><p className="text-sm font-bold">{profile.full_name || profile.email || "Administrator"}</p><p className="text-xs text-muted-foreground">Authorised administrator</p></div></div>
    </header>
    <div className="mx-auto grid max-w-[1600px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[250px_minmax(0,1fr)] lg:px-8">
      <aside className="rounded-2xl border border-border bg-surface p-4 lg:sticky lg:top-5 lg:h-[calc(100vh-40px)] lg:overflow-y-auto">
        <nav aria-label="Administrator navigation" className="space-y-5">{groups.map((group) => <section key={group.title}><h2 className="mb-2 px-2 text-[11px] font-extrabold uppercase tracking-[.15em] text-muted-foreground">{group.title}</h2><ul className="space-y-1">{group.links.map(([label, href]) => <li key={href}><Link href={href} className="block rounded-lg px-3 py-2 text-sm font-semibold text-foreground hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{label}</Link></li>)}</ul></section>)}</nav>
      </aside>
      <main className="min-w-0">{children}</main>
    </div>
  </div>;
}
