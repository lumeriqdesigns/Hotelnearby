import Link from "next/link";
import { FileText, FolderTree, Image as ImageIcon, PenSquare, Globe } from "lucide-react";
import { requireUser } from "@/lib/admin";
import SignOutButton from "@/components/admin/SignOutButton";

const nav = [
  { href: "/admin", label: "Posts", icon: FileText },
  { href: "/admin/posts/new", label: "New post", icon: PenSquare },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/media", label: "Media", icon: ImageIcon },
];

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = await requireUser();

  if (!isAdmin) {
    return (
      <main className="section">
        <div className="container max-w-lg">
          <div className="card p-7">
            <h1 className="text-xl font-extrabold">Access not allowed</h1>
            <p className="mt-2 text-sm muted">
              {user.email} is signed in but is not on the admin list. Add this email to the admin_users table in
              Supabase, then reload.
            </p>
            <div className="mt-5"><SignOutButton /></div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="container py-8">
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-4">
            <p className="truncate text-xs muted">{user.email}</p>
            <nav className="mt-3 flex flex-row flex-wrap gap-1 lg:flex-col">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold hover:bg-brand-50 dark:hover:bg-[#1a2a20]">
                  <n.icon size={16} /> {n.label}
                </Link>
              ))}
              <Link href="/blog" target="_blank" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold hover:bg-brand-50 dark:hover:bg-[#1a2a20]">
                <Globe size={16} /> View blog
              </Link>
            </nav>
            <div className="mt-4"><SignOutButton /></div>
          </div>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
