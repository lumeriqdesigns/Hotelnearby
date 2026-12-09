'use client';

import Link from 'next/link';
import { signOut } from '@/app/(auth)/actions';

export function UserMenu({ name, role, dashboardHref }: { name: string; role: 'admin' | 'provider'; dashboardHref: string }) {
  return <details className="relative">
    <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-pine/10 bg-white/70 px-3 py-2 text-sm font-semibold text-pine outline-none hover:bg-mist focus-visible:ring-4 focus-visible:ring-saffron/50">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-pine text-xs font-bold text-white" aria-hidden="true">{(name.trim()[0] || 'H').toUpperCase()}</span>
      <span className="max-w-28 truncate">{name || 'Account'}</span>
      <span aria-hidden="true" className="text-xs">⌄</span>
    </summary>
    <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 rounded-2xl border border-white/80 bg-white/95 p-2 shadow-xl backdrop-blur-xl">
      <p className="px-3 py-2 text-xs capitalize text-ink/65">{role} account</p>
      <Link href={dashboardHref} className="block rounded-xl px-3 py-2 text-sm font-medium text-pine hover:bg-mist">Open dashboard</Link>
      <form action={signOut}><button type="submit" className="w-full rounded-xl px-3 py-2 text-left text-sm font-semibold text-red-700 hover:bg-red-50">Sign out</button></form>
    </div>
  </details>;
}
