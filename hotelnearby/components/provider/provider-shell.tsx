'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, Building2, CreditCard, LayoutDashboard, ListChecks, MessageSquare, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { UserMenu } from '@/components/auth/user-menu';
import { cn } from '@/lib/utils';

const items = [
  { label: 'Overview', href: '/provider', icon: LayoutDashboard },
  { label: 'Listings', href: '/provider/listings', icon: ListChecks },
  { label: 'Enquiries', href: '/provider/enquiries', icon: MessageSquare },
  { label: 'Analytics', href: '/provider/analytics', icon: BarChart3, featured: true },
  { label: 'Business profile', href: '/provider/profile', icon: Building2 },
  { label: 'Plan and billing', href: '/provider/billing', icon: CreditCard },
];

export function ProviderShell({ children, name, businessName, unreadCount, aiUsesLeft, hasAnalytics }: { children: ReactNode; name: string; businessName: string; unreadCount: number; aiUsesLeft: number; hasAnalytics: boolean }) {
  const pathname = usePathname();
  const active = (href: string) => href === '/provider' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return <div className="min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]"><a className="skip-link" href="#provider-main">Skip to content</a>
    <aside className="hidden border-r border-pine/10 bg-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
      <Link href="/provider" className="border-b border-pine/10 px-6 py-6"><span className="font-display text-xl font-bold tracking-tight text-pine">Hotelnearby</span><span className="mt-1 block truncate text-xs text-ink/65">{businessName}</span></Link>
      <nav aria-label="Provider dashboard" className="flex-1 space-y-1 px-3 py-5">
        {items.map(({ label, href, icon: Icon, featured }) => <Link key={href} href={href} aria-current={active(href) ? 'page' : undefined} className={cn('flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors', active(href) ? 'bg-mist text-pine' : 'text-ink/65 hover:bg-mist/70 hover:text-pine')}>
          <Icon className="h-[18px] w-[18px] shrink-0" /> <span className="flex-1">{label}</span>
          {label === 'Enquiries' && unreadCount > 0 && <span className="rounded-full bg-saffron px-2 py-0.5 text-[11px] font-bold text-ink">{unreadCount > 99 ? '99+' : unreadCount}</span>}
          {featured && !hasAnalytics && <span title="Featured plan required" className="flex items-center gap-1 text-[10px] text-ink/65"><span aria-hidden="true">🔒</span> Featured plan</span>}
        </Link>)}
      </nav>
      <div className="border-t border-pine/10 p-4"><p className="text-xs leading-5 text-ink/65">Helping guests find a place to stay across Kwara State.</p></div>
    </aside>
    <div className="min-w-0">
      <header className="sticky top-0 z-30 flex min-h-[68px] items-center justify-between gap-3 border-b border-pine/10 bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-6">
        <div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{businessName}</p><p className="text-xs text-ink/65">Provider workspace</p></div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-4"><span className="inline-flex items-center gap-1.5 rounded-full border border-pine/10 bg-mist px-3 py-2 text-xs font-semibold text-pine"><Sparkles className="h-3.5 w-3.5" /><span>{aiUsesLeft} AI uses left</span></span><UserMenu name={name} role="provider" dashboardHref="/provider" /></div>
      </header>
      <main id="provider-main" tabIndex={-1} className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-6 sm:px-6 sm:pt-8 lg:px-8 lg:pb-10">{children}</main>
    </div>
    <nav aria-label="Mobile provider navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-pine/10 bg-white/98 px-1 pb-[env(safe-area-inset-bottom)] pt-2 shadow-[0_-8px_24px_rgba(11,31,28,0.06)] lg:hidden">
      {items.map(({ label, href, icon: Icon, featured }) => <Link key={href} href={href} aria-current={active(href) ? 'page' : undefined} className={cn('relative flex min-w-0 flex-col items-center gap-1 rounded-lg px-0.5 py-1.5 text-center text-[10px] font-medium', active(href) ? 'text-pine' : 'text-ink/65')}>
        <span className="relative" title={featured && !hasAnalytics ? 'Featured plan required' : label}><Icon className="h-[18px] w-[18px]" />{label === 'Enquiries' && unreadCount > 0 && <span className="absolute -right-3 -top-2 min-w-4 rounded-full bg-saffron px-1 text-center text-[9px] font-bold leading-4 text-ink ring-2 ring-white">{unreadCount > 9 ? '9+' : unreadCount}</span>}{featured && !hasAnalytics && <span className="absolute -right-2 -top-1 text-[9px]">🔒</span>}</span><span className="max-w-full truncate">{label === 'Business profile' ? 'Profile' : label === 'Plan and billing' ? 'Billing' : label}</span>
        {featured && !hasAnalytics && <span className="-mt-1 text-[8px] leading-none text-ink/65">Featured plan</span>}
      </Link>)}
    </nav>
  </div>;
}
