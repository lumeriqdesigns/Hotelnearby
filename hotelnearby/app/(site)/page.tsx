import type { Metadata } from 'next';
import { Suspense } from 'react';
import { unstable_cache } from 'next/cache';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, CheckCircle2, MapPin, MessageCircle, Search, Sparkles } from 'lucide-react';
import { PageContainer } from '@/components/layout/page-container';
import { SectionHeading } from '@/components/layout/section-heading';
import { BentoGrid } from '@/components/ui/bento-grid';
import { BentoTile } from '@/components/ui/bento-tile';
import { GlassCard } from '@/components/ui/glass-card';
import { Button } from '@/components/ui/button';
import { createPublicClient } from '@/lib/supabase/public';
import { publicEnv } from '@/lib/env';

export const revalidate = 60;
export const metadata: Metadata = {
  title: 'Find a place to stay in Kwara State',
  description: 'Explore hotels, guesthouses and lodges in Ilorin, Offa and Omu-Aran. Compare properties and contact the hotel directly.',
  alternates: { canonical: '/' },
  openGraph: { title: 'Where are you staying? | Hotelnearby', description: 'Find hotels and local stays across Kwara State.', url: '/', type: 'website', images: [{ url: '/og?title=Find%20a%20place%20to%20stay%20in%20Kwara&description=Hotels%2C%20lodges%20and%20guesthouses%20in%20Ilorin%2C%20Offa%20and%20Omu-Aran', width: 1200, height: 630, alt: 'Hotelnearby — places to stay in Kwara State' }] },
  twitter: { card: 'summary_large_image', title: 'Find a place to stay in Kwara State | Hotelnearby', description: 'Explore hotels, guesthouses and lodges across Kwara State.', images: ['/og?title=Find%20a%20place%20to%20stay%20in%20Kwara'] },
};

type Featured = { id: string; title: string; slug: string; type: string; cover_image_url: string | null; price_from_kobo: number | null; location_id: string };

const getHomeData = unstable_cache(async () => {
  const supabase = createPublicClient();
  const [{ data: locations }, { data: featured }, { data: blog }, { data: journal }, { data: earlyBird }] = await Promise.all([
    supabase.from('locations').select('id,name,slug,description,cover_image_url').eq('is_active', true).order('sort_order').limit(3),
    supabase.from('listings').select('id,title,slug,type,cover_image_url,price_from_kobo,location_id').eq('status', 'approved').eq('is_paused', false).eq('is_featured', true).order('rank', { ascending: false }).order('created_at', { ascending: false }).limit(4),
    supabase.from('posts').select('id,title,slug,excerpt,cover_image_url,published_at').eq('type', 'blog').eq('status', 'published').order('published_at', { ascending: false }).limit(2),
    supabase.from('posts').select('id,title,slug,excerpt,cover_image_url,published_at').eq('type', 'journal').eq('status', 'published').order('published_at', { ascending: false }).limit(2),
    supabase.rpc('early_bird_available'),
  ]);
  const towns = await Promise.all((locations ?? []).map(async (location) => {
    const { count } = await supabase.from('listings').select('id', { count: 'exact', head: true }).eq('location_id', location.id).eq('status', 'approved').eq('is_paused', false);
    return { ...location, hotelCount: count ?? 0 };
  }));
  return { towns, featured: (featured ?? []) as Featured[], blog: blog ?? [], journal: journal ?? [], earlyBird: earlyBird.data === true };
}, ['public-home-data-v1'], { revalidate: 300, tags: ['public-listings', 'public-posts', 'public-locations'] });

function naira(kobo: number | null) { return kobo == null ? 'Ask the property for its rates' : `From ₦${(kobo / 100).toLocaleString('en-NG')} per night`; }

async function HomeContent() {
  const { towns, featured, blog, journal, earlyBird } = await getHomeData();
  const siteUrl = publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  const organization = { '@context': 'https://schema.org', '@type': 'Organization', name: 'Hotelnearby', url: siteUrl, description: 'Accommodation discovery platform serving Kwara State, Nigeria.' };
  const website = { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Hotelnearby', url: siteUrl, potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${siteUrl}/accommodations?q={search_term_string}` }, 'query-input': 'required name=search_term_string' } };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([organization, website]).replace(/</g, '\\u003c') }} />
    <section className="relative isolate overflow-hidden bg-pine text-white">
      <Image src="https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=2200&q=85" alt="Welcoming hotel interior" fill priority sizes="100vw" className="-z-20 object-cover object-center" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#082923]/90 via-[#082923]/70 to-[#082923]/40" />
      <PageContainer className="grid min-h-[650px] items-center gap-12 py-16 lg:grid-cols-[1fr_0.92fr] lg:py-24">
        <div className="max-w-2xl"><p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-sm text-white/85"><MapPin className="h-4 w-4 text-saffron" /> Ilorin · Offa · Omu-Aran</p><h1 className="font-display text-5xl font-semibold leading-[1.04] tracking-tight sm:text-6xl">A good place to stay starts with a good search.</h1><p className="mt-6 max-w-xl text-lg leading-8 text-white/80">Explore hotels, guesthouses and lodges around Kwara State. Compare the details, then speak with the property directly.</p><div className="mt-8 flex flex-wrap gap-4 text-sm text-white/75"><span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-saffron"/>No guest account needed</span><span className="inline-flex items-center gap-2"><MessageCircle className="h-4 w-4 text-saffron"/>Contact hotels directly</span></div></div>
        <GlassCard variant="on-photo" className="rounded-[1.75rem] p-6 shadow-2xl sm:p-8">
          <div className="flex items-center gap-2 text-sm font-semibold text-white/80"><Search className="h-4 w-4 text-saffron"/> Find your next stay</div>
          <h2 className="mt-3 font-display text-3xl font-semibold">Where are you staying?</h2>
          <form action="/accommodations" method="get" className="mt-7 space-y-4">
            <label className="block text-sm font-medium text-white/85">Town<select required name="town" defaultValue="" className="mt-2 h-12 w-full rounded-xl border border-white/25 bg-white px-3 text-sm text-ink outline-none focus:border-saffron focus:ring-2 focus:ring-saffron/40"><option value="" disabled>Choose a town</option>{towns.map((town) => <option key={town.id} value={town.id}>{town.name}</option>)}</select></label>
            <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium text-white/85">Check-in (optional)<input type="date" name="check_in" className="mt-2 h-12 w-full rounded-xl border border-white/25 bg-white px-3 text-sm text-ink outline-none focus:border-saffron"/></label><label className="block text-sm font-medium text-white/85">Check-out (optional)<input type="date" name="check_out" className="mt-2 h-12 w-full rounded-xl border border-white/25 bg-white px-3 text-sm text-ink outline-none focus:border-saffron"/></label></div>
            <Button type="submit" size="lg" className="w-full bg-saffron text-ink hover:bg-[#F2CA65]">Search accommodations <ArrowRight className="h-4 w-4"/></Button>
          </form>
          <p className="mt-4 text-xs leading-5 text-white/65">Dates help you keep track of your plans. Confirm room availability and rates with the hotel.</p>
        </GlassCard>
      </PageContainer>
    </section>

    <PageContainer className="py-16 sm:py-20">
      {featured.length > 0 && <section><div className="flex flex-wrap items-end justify-between gap-4"><SectionHeading eyebrow="A closer look" title="Featured hotels" description="A few properties that have chosen to stand out on Hotelnearby."/><Link href="/accommodations?sort=recommended" className="inline-flex items-center gap-2 text-sm font-semibold text-pine">Explore all stays <ArrowUpRight className="h-4 w-4"/></Link></div><BentoGrid className="mt-8">{featured.map((hotel, index) => <BentoTile key={hotel.id} size={index === 0 ? 'hero' : 'small'} className={`group overflow-hidden p-0 ${index === 0 ? 'min-h-[360px]' : 'min-h-[230px]'}`}><Link href={`/accommodations/${hotel.slug}`} className="relative flex h-full min-h-[230px] flex-col justify-end overflow-hidden rounded-2xl bg-pine text-white">{hotel.cover_image_url ? <Image src={hotel.cover_image_url} alt={hotel.title} fill sizes={index === 0 ? '(max-width:768px) 100vw, 66vw' : '(max-width:768px) 100vw, 33vw'} className="object-cover transition duration-500 group-hover:scale-105"/> : <div className="absolute inset-0 bg-lagoon"/>}<div className="absolute inset-0 bg-gradient-to-t from-[#071E19]/90 via-[#071E19]/20 to-transparent"/><div className="relative p-5 sm:p-6"><span className="rounded-full bg-saffron px-3 py-1 text-xs font-bold text-ink">Featured</span><h3 className="mt-3 font-display text-2xl font-semibold">{hotel.title}</h3><p className="mt-1 text-sm text-white/75">{towns.find((town) => town.id === hotel.location_id)?.name ?? 'Kwara State'} · {hotel.type}</p><p className="mt-3 text-sm font-medium text-white">{naira(hotel.price_from_kobo)}</p></div></Link></BentoTile>)}</BentoGrid></section>}

      <section className="mt-16 sm:mt-20"><SectionHeading eyebrow="Start with a town" title="Explore our launch towns" description="We are starting in three Kwara State towns, with more places to come."/><div className="mt-7 grid gap-4 md:grid-cols-3">{towns.map((town, index) => <Link key={town.id} href={`/locations/${town.slug}`} className="group relative min-h-[220px] overflow-hidden rounded-3xl border border-pine/10 bg-mist p-6 transition hover:-translate-y-1 hover:shadow-lg">{town.cover_image_url && <Image src={town.cover_image_url} alt="" fill sizes="(max-width:768px) 100vw, 33vw" className="object-cover opacity-20 transition group-hover:opacity-30"/>}<div className="relative flex h-full flex-col justify-between"><span className="text-sm font-semibold text-lagoon">0{index + 1} / Kwara State</span><div><h3 className="font-display text-3xl font-semibold text-ink">{town.name}</h3><p className="mt-2 text-sm text-ink/65">{town.hotelCount} {town.hotelCount === 1 ? 'stay' : 'stays'} listed</p><span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-pine">Explore town <ArrowUpRight className="h-4 w-4"/></span></div></div></Link>)}</div></section>

      <section className="mt-16 sm:mt-20"><SectionHeading eyebrow="For guests" title="How Hotelnearby works" description="You can find a place and contact the people who run it, without creating an account."/><BentoGrid className="mt-7"><BentoTile size="wide" className="bg-mist"><span className="text-sm font-semibold text-lagoon">01 / Search</span><h3 className="mt-3 font-display text-2xl font-semibold">Choose where you need to stay.</h3><p className="mt-2 max-w-md text-sm leading-6 text-ink/65">Start with a town and browse the hotels, guesthouses and lodges listed there.</p></BentoTile><BentoTile size="wide" className="bg-white"><span className="text-sm font-semibold text-lagoon">02 / Compare</span><h3 className="mt-3 font-display text-2xl font-semibold">Look through the details.</h3><p className="mt-2 max-w-md text-sm leading-6 text-ink/65">Compare photos, facilities, location and the rates shared by each property.</p></BentoTile><BentoTile size="wide" className="bg-pine text-white"><span className="text-sm font-semibold text-saffron">03 / Contact</span><h3 className="mt-3 font-display text-2xl font-semibold">Speak to the hotel directly.</h3><p className="mt-2 max-w-md text-sm leading-6 text-white/70">Ask about availability, room options and payment arrangements with the property.</p></BentoTile></BentoGrid></section>

      <section className="mt-16 sm:mt-20"><GlassCard className="grid gap-6 rounded-3xl bg-mist p-7 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center"><div><p className="text-sm font-semibold text-lagoon">For accommodation providers</p><h2 className="mt-2 max-w-2xl font-display text-3xl font-semibold text-ink sm:text-4xl">Help guests find your property.</h2><p className="mt-3 max-w-2xl leading-7 text-ink/65">Create a listing, add the details guests need and receive enquiries from people looking for a place to stay.</p><p className="mt-4 font-semibold text-pine">14-day free trial · No card needed</p>{earlyBird && <p className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-lagoon"><Sparkles className="h-4 w-4"/>Early-bird offer: 20% off for your first year.</p>}</div><div className="flex flex-wrap gap-3"><Button asChild size="lg"><Link href="/register">List your property <ArrowUpRight className="h-4 w-4"/></Link></Button><Button asChild variant="outline" size="lg"><Link href="/pricing">View plans</Link></Button></div></GlassCard></section>

      {(blog.length > 0 || journal.length > 0) && <section className="mt-16 grid gap-12 sm:mt-20 lg:grid-cols-2">{blog.length > 0 && <div><div className="flex items-end justify-between gap-3"><SectionHeading eyebrow="From the blog" title="Useful reads" description="Guides and ideas for planning a stay."/><Link href="/blog" className="text-sm font-semibold text-lagoon">All posts</Link></div><div className="mt-5 space-y-3">{blog.map((post) => <Link key={post.id} href={`/blog/${post.slug}`} className="block rounded-2xl border border-pine/10 bg-white p-5 transition hover:border-lagoon/40"><h3 className="font-display text-xl font-semibold">{post.title}</h3>{post.excerpt && <p className="mt-2 line-clamp-2 text-sm leading-6 text-ink/65">{post.excerpt}</p>}</Link>)}</div></div>}{journal.length > 0 && <div><div className="flex items-end justify-between gap-3"><SectionHeading eyebrow="The journal" title="Notes from the area" description="Stories and updates from the towns we serve."/><Link href="/journal" className="text-sm font-semibold text-lagoon">All stories</Link></div><div className="mt-5 space-y-3">{journal.map((post) => <Link key={post.id} href={`/journal/${post.slug}`} className="block rounded-2xl border border-pine/10 bg-white p-5 transition hover:border-lagoon/40"><h3 className="font-display text-xl font-semibold">{post.title}</h3>{post.excerpt && <p className="mt-2 line-clamp-2 text-sm leading-6 text-ink/65">{post.excerpt}</p>}</Link>)}</div></div>}</section>}

      <section id="faq" className="mt-16 scroll-mt-24 sm:mt-20"><SectionHeading eyebrow="A few things to know" title="Frequently asked questions"/><div className="mt-6 grid gap-4 md:grid-cols-2">{[{q:'Do I need an account to find a hotel?',a:'No. You can browse listings, compare properties and contact a hotel without signing up.'},{q:'Can I book or pay for a room on Hotelnearby?',a:'No. Hotelnearby helps you find and contact a property. You arrange availability, booking and payment directly with the hotel.'},{q:'Which towns are available?',a:'Our first launch towns are Ilorin, Offa and Omu-Aran in Kwara State.'},{q:'How can I list my property?',a:'Hotel owners can create a provider account and start with a 14-day free trial. Plan details are on the pricing page.'}].map((item) => <div key={item.q} className="rounded-2xl border border-pine/10 bg-white p-5"><h3 className="font-semibold text-ink">{item.q}</h3><p className="mt-2 text-sm leading-6 text-ink/65">{item.a}</p></div>)}</div><p className="mt-5 text-sm text-ink/65">Still have a question? <Link href="/contact" className="font-semibold text-lagoon underline underline-offset-4">Contact us</Link>.</p></section>
    </PageContainer>
  </>;
}


function HomeSkeleton() {
  return <div className="mx-auto max-w-7xl animate-pulse px-4 py-12 sm:px-6 lg:px-8" aria-label="Loading featured stays" role="status"><span className="sr-only">Loading Hotelnearby…</span><div className="h-[420px] rounded-[2rem] bg-pine/10"/><div className="mt-12 grid gap-4 sm:grid-cols-3">{[0,1,2].map((n)=><div key={n} className="h-56 rounded-3xl bg-mist"/>)}</div></div>;
}

export default function HomePage() {
  return <Suspense fallback={<HomeSkeleton />}><HomeContent /></Suspense>;
}
