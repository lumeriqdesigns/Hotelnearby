import Link from "next/link";

import { Container } from "@/components/ui/container";
import { MobileNav, type NavItem } from "@/components/ui/mobile-nav";
import { NavLink } from "@/components/ui/nav-link";

import { Wordmark } from "./wordmark";

const primaryLinks: NavItem[] = [
  { label: "Destinations", href: "/destinations" },
  { label: "Accommodation", href: "/categories" },
  { label: "Travel Journal", href: "/journal" },
  { label: "Events", href: "/events" },
];

const secondaryLinks: NavItem[] = [
  { label: "Nearby places", href: "/nearby" },
  { label: "Travel tools", href: "/travel-tools" },
  { label: "My travel", href: "/my-travel" },
  { label: "About Hotelnearby", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-white/95 shadow-[0_4px_24px_rgba(23,43,70,0.06)] backdrop-blur-xl">
      <Container className="relative flex min-h-[72px] items-center justify-between gap-3 py-3">
        <Wordmark />
        <nav aria-label="Main navigation" className="hidden items-center gap-0.5 xl:flex">
          {primaryLinks.map((item) => (
            <NavLink key={item.href} href={item.href}>{item.label}</NavLink>
          ))}
        </nav>
        <div className="hidden items-center gap-2 xl:flex">
          <Link href="/search" aria-label="Search accommodation" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-bold text-primary transition hover:border-primary hover:bg-surface-muted">
            <span aria-hidden="true">⌕</span> Search stays
          </Link>
          <Link href="/providers/register" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground transition hover:bg-primary-hover">
            List your property
          </Link>
          <Link href="/sign-in" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-primary transition hover:bg-surface-muted">
            Sign in
          </Link>
        </div>
        <div className="flex items-center gap-2 xl:hidden">
          <Link href="/search" aria-label="Search accommodation" className="inline-flex min-h-11 items-center rounded-md border border-border px-3 text-sm font-semibold">
            Search
          </Link>
          <MobileNav items={[
            { label: "Search accommodation", href: "/search" },
            ...primaryLinks,
            ...secondaryLinks,
            { label: "List your property", href: "/providers/register" },
            { label: "Sign in", href: "/sign-in" },
          ]} />
        </div>
      </Container>
    </header>
  );
}
