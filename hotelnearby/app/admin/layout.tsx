import type { ReactNode } from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Admin workspace', robots: { index: false, follow: false, noarchive: true } };
import Link from 'next/link';
import { DashboardAccountBar } from '@/components/auth/dashboard-account-bar';
import { requireAdmin } from '@/lib/admin/auth';

const nav = [
  ['Overview', '/admin'], ['Providers', '/admin/providers'], ['Listings review', '/admin/listings'],
  ['Enquiries', '/admin/enquiries'], ['Messages', '/admin/messages'], ['Plans', '/admin/plans'],
  ['Locations', '/admin/locations'], ['Posts', '/admin/posts'], ['Settings', '/admin/settings'], ['Legal documents', '/admin/legal'],
  ['Email log', '/admin/emails'], ['Payments', '/admin/payments'],
];
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return <div className="min-h-dvh bg-[#F4F7F5]"><a className="skip-link" href="#admin-main">Skip to content</a><DashboardAccountBar expectedRole="admin"/><div className="mx-auto grid max-w-[1600px] gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:px-8"><aside className="h-fit rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"><div className="px-3 pb-3 pt-2"><p className="text-sm font-semibold text-ink">Admin workspace</p><p className="mt-1 text-xs text-slate-500">Manage Hotelnearby</p></div><nav className="grid grid-cols-2 gap-1 lg:grid-cols-1">{nav.map(([label, href]) => <Link key={href} href={href} className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-mist hover:text-pine">{label}</Link>)}</nav></aside><div id="admin-main" tabIndex={-1} className="min-w-0">{children}</div></div></div>;
}
