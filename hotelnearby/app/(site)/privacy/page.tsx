import type { Metadata } from 'next';
import { BreadcrumbJsonLd } from '@/components/public/breadcrumb-jsonld';
import { PageContainer } from '@/components/layout/page-container';
import { SectionHeading } from '@/components/layout/section-heading';
import { createPublicClient } from '@/lib/supabase/public';
import { getMarkdownHeadings, SafeMarkdown } from '@/lib/public/markdown';

export const revalidate = 60;
export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'Read the current Hotelnearby privacy policy and learn how information is handled when you use the platform.',
  alternates: { canonical: '/privacy' },
  openGraph: { title: 'Hotelnearby privacy policy', description: 'How Hotelnearby handles information and privacy.', url: '/privacy', type: 'article', images: [{ url: '/og?title=Hotelnearby%20privacy%20policy&description=How%20Hotelnearby%20handles%20information%20and%20privacy.', width: 1200, height: 630, alt: 'Hotelnearby privacy policy' }] },
  twitter: { card: 'summary_large_image', title: 'Hotelnearby privacy policy', description: 'How Hotelnearby handles information and privacy.', images: ['/og?title=Hotelnearby%20privacy%20policy&description=How%20Hotelnearby%20handles%20information%20and%20privacy'] },
};

export default async function PrivacyPage() {
  const supabase = createPublicClient();
  const { data, error } = await supabase.from('legal_documents').select('title,version,content,published_at').eq('doc_type', 'privacy').eq('is_current', true).maybeSingle();
  const headings = data ? getMarkdownHeadings(data.content) : [];
  const showContents = Boolean(data && data.content.length > 1800 && headings.length >= 3);
  return <> <BreadcrumbJsonLd items={[{ name: 'Home', path: '/' }, { name: 'Privacy policy', path: '/privacy' }]} /> <PageContainer className="py-14 sm:py-20"><div className="max-w-3xl"><p className="text-sm font-semibold text-lagoon">Legal</p><h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">{data?.title ?? 'Privacy policy'}</h1><p className="mt-5 text-lg leading-8 text-ink/65">How information is handled when you visit or use Hotelnearby.</p></div>
    {error ? <div role="status" className="mt-8 rounded-3xl border border-amber-200 bg-amber-50 p-8"><h2 className="font-display text-2xl font-semibold text-amber-950">We could not load the privacy policy just now.</h2><p className="mt-2 text-sm leading-6 text-amber-900">Please try again shortly.</p></div> : data ? <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_240px]"><article className="min-w-0 rounded-3xl border border-pine/10 bg-white p-6 sm:p-9"><div className="flex flex-wrap gap-x-5 gap-y-2 border-b border-pine/10 pb-5 text-xs text-ink/65"><span>Version {data.version}</span><span>Last updated {new Date(data.published_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })}</span></div><SafeMarkdown content={data.content}/></article>{showContents && <aside className="h-fit rounded-2xl bg-mist p-5"><h2 className="font-display text-lg font-semibold text-ink">Table of contents</h2><ol className="mt-4 space-y-3">{headings.map((heading) => <li key={heading.id} className={heading.level === 3 ? 'pl-3' : ''}><a href={`#${heading.id}`} className="text-sm leading-5 text-ink/65 hover:text-lagoon">{heading.text}</a></li>)}</ol></aside>}</div> : <div className="mt-8 rounded-3xl border border-pine/10 bg-mist p-8"><h2 className="font-display text-2xl font-semibold text-ink">This document is being updated.</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-ink/65">Our privacy policy is being prepared for publication. Please check back soon for the current version.</p></div>}
  </PageContainer> </>;
}
