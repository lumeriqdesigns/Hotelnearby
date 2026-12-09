'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/auth/logo';
import { UserMenu } from '@/components/auth/user-menu';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/lib/utils';

const links = [
  { label: 'Home', href: '/' },
  { label: 'Accommodations', href: '/accommodations' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Blog', href: '/blog' },
  { label: 'Journal', href: '/journal' },
];

export function SiteNavbar({ signedIn, dashboardHref, accountName = 'Account', accountRole = 'provider' }: { signedIn: boolean; dashboardHref: string; accountName?: string; accountRole?: 'admin' | 'provider' }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update(); window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open]);
  const active = (href: string) => href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
  const navLinks = links.map((link) => <Link key={link.href} href={link.href} aria-current={active(link.href) ? 'page' : undefined} className={cn('rounded-full px-3 py-2 text-sm font-medium transition-colors hover:bg-mist hover:text-pine', active(link.href) ? 'bg-mist text-pine' : 'text-ink/75')}>{link.label}</Link>);
  return <header className={cn('sticky top-0 z-40 border-b transition-all duration-200', scrolled ? 'border-pine/10 bg-white/95 shadow-sm backdrop-blur-xl' : 'border-white/25 bg-white/75 backdrop-blur-xl')}>
    <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
      <Logo />
      <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">{navLinks}</nav>
      <div className="flex items-center gap-2">
        {signedIn ? <div className="hidden sm:block"><UserMenu name={accountName} role={accountRole} dashboardHref={dashboardHref} /></div> : <Link href="/login" className="hidden rounded-full px-3 py-2 text-sm font-semibold text-pine hover:bg-mist sm:inline-flex">Log in</Link>}
        <Button asChild size="sm"><Link href="/register">List your hotel</Link></Button>
        <IconButton label={open ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={open} aria-controls="mobile-navigation" className="lg:hidden" onClick={() => setOpen((value) => !value)}>{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</IconButton>
      </div>
    </div>
    <div id="mobile-navigation" hidden={!open} className="absolute left-3 right-3 top-[calc(100%+8px)] rounded-2xl border border-white/80 bg-white/90 p-3 shadow-xl backdrop-blur-2xl lg:hidden"><nav aria-label="Mobile navigation" className="grid gap-1">{navLinks}{signedIn ? <div className="px-2 py-2"><UserMenu name={accountName} role={accountRole} dashboardHref={dashboardHref} /></div> : <Link href="/login" className="rounded-xl px-3 py-3 text-sm font-semibold text-pine hover:bg-mist">Log in</Link>}</nav></div>
  </header>;
}
