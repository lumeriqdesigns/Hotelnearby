import Link from 'next/link';
import { PageContainer } from '@/components/layout/page-container';
import { SiteNavbarServer } from '@/components/layout/site-navbar-server';
import { SiteFooter } from '@/components/layout/site-footer';
import { Button } from '@/components/ui/button';
export default function NotFound() { return <><SiteNavbarServer /><main id="main-content"><PageContainer className="flex min-h-[55vh] flex-col items-center justify-center py-20 text-center"><p className="text-sm font-semibold text-lagoon">404 · Page not found</p><h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">We can’t find that page.</h1><p className="mt-3 max-w-md text-ink/65">The link may be out of date, or the page may have moved.</p><Button asChild className="mt-7"><Link href="/">Back to home</Link></Button></PageContainer></main><SiteFooter /></>; }
