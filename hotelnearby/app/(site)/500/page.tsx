import Link from 'next/link';
import type { Metadata } from 'next';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Server error', description: 'Hotelnearby could not complete the request.', robots: { index: false, follow: false } };
export default function ServerErrorPage() { return <section className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-5 py-16 text-center"><p className="font-semibold text-lagoon">500 · Server error</p><h1 className="mt-3 font-display text-4xl font-semibold">We are having a little trouble.</h1><p className="mt-3 text-ink/65">Please try again shortly.</p><Link className="mt-6 rounded-xl bg-pine px-5 py-3 text-sm font-semibold text-white" href="/">Return to Hotelnearby</Link></section>; }
