import type { Metadata } from 'next';
import { BreadcrumbJsonLd } from '@/components/public/breadcrumb-jsonld';
import { PageContainer } from '@/components/layout/page-container';
import { createPublicClient } from '@/lib/supabase/public';
import { getMarkdownHeadings, SafeMarkdown } from '@/lib/public/markdown';

export const revalidate = 60;
export const metadata: Metadata = {
  title: 'Terms of use',
  description: 'Read the current terms that apply when you use Hotelnearby to discover accommodation or list a property.',
  alternates: { canonical: '/terms' },
  openGraph: { title: 'Hotelnearby terms of use', description: 'Terms for guests and accommodation providers using Hotelnearby.', url: '/terms', type: 'article', images: [{ url: '/og?title=Hotelnearby%20terms%20of%20use&description=Terms%20for%20guests%20and%20accommodation%20providers%20using%20Hotelnearby.', width: 1200, height: 630, alt: 'Hotelnearby terms of use' }] },
  twitter: { card: 'summary_large_image', title: 'Hotelnearby terms of use', description: 'Terms for guests and accommodation providers using Hotelnearby.', images: ['/og?title=Hotelnearby%20terms%20of%20use&description=Terms%20for%20guests%20and%20accommodation%20providers'] },
};

export default async function TermsPage() {
  const supabase = createPublicClient();
  const { data, error } = await supabase.from('legal_documents').select('title,version,content,published_at').eq('doc_type', 'terms').eq('is_current', true).maybeSingle();
  const headings = data ? getMarkdownHeadings(data.content) : [];
  const showContents = Boolean(data && data.content.length > 1800 && headings.length >= 3);
  return <> <BreadcrumbJsonLd items={[{ name: 'Home', path: '/' }, { name: 'Terms of use', path: '/terms' }]} /> <PageContainer className="py-14 sm:py-20"><div className="max-w-3xl"><p className="text-sm font-semibold text-lagoon">Legal</p><h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">{data?.title ?? 'Terms of use'}</h1><p className="mt-5 text-lg leading-8 text-ink/65">The terms that apply when you use Hotelnearby to find accommodation or list a property.</p></div>
    {error ? <div role="status" className="mt-8 rounded-3xl border border-amber-200 bg-amber-50 p-8"><h2 className="font-display text-2xl font-semibold text-amber-950">We could not load the terms of use just now.</h2><p className="mt-2 text-sm leading-6 text-amber-900">Please try again shortly.</p></div> : data ? <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_240px]"><article className="min-w-0 rounded-3xl border border-pine/10 bg-white p-6 sm:p-9"><div className="flex flex-wrap gap-x-5 gap-y-2 border-b border-pine/10 pb-5 text-xs text-ink/65"><span>Version {data.version}</span><span>Last updated {new Date(data.published_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })}</span></div><SafeMarkdown content={data.content}/></article>{showContents && <aside className="h-fit rounded-2xl bg-mist p-5"><h2 className="font-display text-lg font-semibold text-ink">Table of contents</h2><ol className="mt-4 space-y-3">{headings.map((heading) => <li key={heading.id} className={heading.level === 3 ? 'pl-3' : ''}><a href={`#${heading.id}`} className="text-sm leading-5 text-ink/65 hover:text-lagoon">{heading.text}</a></li>)}</ol></aside>}</div> : <div className="mt-8 rounded-3xl border border-pine/10 bg-mist p-8"><h2 className="font-display text-2xl font-semibold text-ink">This document is being updated.</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-ink/65">Our terms of use are being prepared for publication. Please check back soon for the current version.</p></div>}
  </PageContainer> </>;
}
