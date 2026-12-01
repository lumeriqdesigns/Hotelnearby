import Link from "next/link";

import { Container } from "@/components/ui/container";
import { SITE } from "@/lib/site";

const footerGroups = [
  { title: "Explore", links: [
    { label: "Search accommodation", href: "/search" },
    { label: "Destinations", href: "/destinations" },
    { label: "Accommodation types", href: "/categories" },
    { label: "Nearby places", href: "/nearby" },
    { label: "Events", href: "/events" },
  ]},
  { title: "Discover", links: [
    { label: "Travel Journal", href: "/journal" },
    { label: "About Hotelnearby", href: "/about" },
    { label: "Frequently asked questions", href: "/faq" },
  ]},
  { title: "For providers", links: [
    { label: "List your property", href: "/providers/register" },
    { label: "Provider sign in", href: "/sign-in" },
  ]},
  { title: "Information", links: [
    { label: "Contact", href: "/contact" },
    { label: "Privacy", href: "/privacy" },
    { label: "Terms", href: "/terms" },
  ]},
];

export function SiteFooter() {
  return (
    <footer className="bg-brand-surface text-brand-surface-foreground">
      <Container className="py-12 sm:py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_repeat(4,1fr)]">
          <div className="max-w-sm">
            <Link href="/" className="text-2xl font-extrabold tracking-tight text-white">{SITE.name}</Link>
            <p className="mt-3 text-sm leading-6 text-brand-surface-muted">{SITE.description}</p>
            <p className="mt-3 text-sm font-semibold text-brand-surface-accent">{SITE.tagline}</p>
          </div>
          {footerGroups.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h2 className="text-sm font-extrabold tracking-wide text-brand-surface-accent">{group.title}</h2>
              <ul className="mt-4 space-y-3">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-brand-surface-muted transition-colors hover:text-white hover:underline">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-3 border-t border-white/20 pt-6 text-xs text-brand-surface-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {SITE.name}. All rights reserved.</p>
          <p>Independent discovery. Contact each property directly. No accommodation bookings are processed here.</p>
        </div>
      </Container>
    </footer>
  );
}
