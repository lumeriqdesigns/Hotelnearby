import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import type { Metadata } from "next";

import { Container, Section } from "@/components/ui/container";
import { Heading, Text } from "@/components/ui/typography";
import { SITE } from "@/lib/site";
import { getPublicHomepageDestinations } from "@/features/destinations/queries";
import { accommodationCategories } from "@/features/search/types";
import { PromotionRail } from "@/features/promotions/promotion-rail";

const cities = [
  { name: "Ilorin", state: "Kwara State", note: "Launch priority", palette: "from-[#d9e7dd] to-[#a8c7b5]", skyline: "M12 82h20V52h14v30h16V38h16v44h17V58h15v24h18V29h17v53h19V48h15v34h16V62h18v20h16" },
  { name: "Offa", state: "Kwara State", note: "Upcoming destination", palette: "from-[#e9dfc9] to-[#c8ae7b]", skyline: "M10 82h18V58h17v24h15V42h18v40h17V52h16v30h18V34h17v48h17V59h17v23h18" },
  { name: "Omu-Aran", state: "Kwara State", note: "Upcoming destination", palette: "from-[#dce5ec] to-[#9eb6c5]", skyline: "M8 82h20V48h18v34h16V61h17v21h16V37h18v45h16V52h18v30h17V43h18v39h16" },
  { name: "Jebba", state: "Kwara State", note: "Upcoming destination", palette: "from-[#e9dfd4] to-[#c5a98e]", skyline: "M10 82h20V57h16v25h17V44h18v38h16V54h17v28h17V34h18v48h16V60h18v22h17" },
  { name: "Lafiagi", state: "Kwara State", note: "Upcoming destination", palette: "from-[#dce8d2] to-[#a7bd8e]", skyline: "M8 82h20V62h16v20h18V47h18v35h16V57h17v25h18V39h17v43h17V52h18v30h16" },
  { name: "Patigi", state: "Kwara State", note: "Upcoming destination", palette: "from-[#e7e0ee] to-[#b6a5cb]", skyline: "M10 82h18V55h17v27h17V41h18v41h17V59h16v23h18V32h18v50h16V50h18v32h17" },
  { name: "Kaiama", state: "Kwara State", note: "Upcoming destination", palette: "from-[#e8e4d2] to-[#c7bf91]", skyline: "M8 82h18V57h18v25h16V46h17v36h18V60h17v22h17V36h18v46h17V55h18v27h16" },
  { name: "Igbaja", state: "Kwara State", note: "Upcoming destination", palette: "from-[#d8e6e8] to-[#9cbec1]", skyline: "M10 82h18V54h18v28h16V42h18v40h16V58h17v24h18V35h17v47h17V52h18v30h16" },
];

export const metadata: Metadata = {
  title: "Find hotels, shortlets and serviced apartments across Nigeria",
  description: "Discover hotels, serviced apartments, shortlets and other accommodation across Nigeria, starting with Ilorin and Kwara. Compare published details and contact providers directly.",
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", title: "Find accommodation across Nigeria | Hotelnearby", description: SITE.description },
};

const categories: [string, string, string][] = [
  ["Hotels", "Comfortable stays for short visits and longer trips", "▦"],
  ["Serviced apartments", "Extra space with the comforts of home", "⌂"],
  ["Shortlets", "Flexible furnished places to stay", "◇"],
  ["Guest houses", "Welcoming, independent accommodation", "⌂"],
  ["Lodges & resorts", "Relaxed stays and getaway settings", "⌁"],
  ["Villas & holiday homes", "Private spaces for family and group trips", "⌂"],
  ["Hostels", "Practical stays for budget-conscious travellers", "▤"],
  ["Boutique stays", "Distinctive places with their own character", "✳"],
];

function SectionIntro({ eyebrow, title, body, href, linkLabel }: { eyebrow: string; title: string; body: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <p className="mb-2 text-xs font-extrabold uppercase tracking-[.18em] text-accent-text">{eyebrow}</p>
        <Heading as="h2" size="h2">{title}</Heading>
        <Text tone="muted" className="mt-2">{body}</Text>
      </div>
      {href && linkLabel ? <Link href={href} className="inline-flex min-h-10 items-center text-sm font-bold text-primary underline-offset-4 hover:underline">{linkLabel} <span aria-hidden="true" className="ml-2">→</span></Link> : null}
    </div>
  );
}

type CityCard = { name: string; state: string; slug: string; status: string; approvedCount?: number; note: string; palette: string; skyline: string };

async function getHomepageCities(): Promise<CityCard[]> {
  const selected = await getPublicHomepageDestinations();
  if (selected === null) {
    return cities.map((city) => ({ ...city, slug: city.name.toLowerCase().replaceAll(" ", "-"), status: "upcoming" }));
  }
  return selected.map((destination, index) => {
    const artwork = cities[index % cities.length]!;
    return {
      name: destination.name,
      slug: destination.slug,
      state: destination.stateName === "Federal Capital Territory" ? destination.stateName : `${destination.stateName} State`,
      status: destination.publicationStatus,
      approvedCount: destination.approvedPropertyCount,
      note: destination.publicationStatus === "published" ? "Destination guide published" : "Upcoming destination",
      palette: artwork.palette,
      skyline: artwork.skyline,
    };
  });
}

async function HomepageDestinationsSection() {
  const homepageCities = await getHomepageCities();
  return (
      <Section spacing="lg" className="pb-12 sm:pb-16">
        <Container>
          <SectionIntro eyebrow="Start exploring" title="Discover places across Nigeria" body="Explore destinations starting with Kwara State. Destination visibility and property counts will reflect approved platform data." href="/destinations" linkLabel="Explore all destinations" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {homepageCities.map((city) => (
              <Link key={city.name} href={`/destinations/${city.slug}`} className="group overflow-hidden rounded-xl border border-border bg-surface shadow-sm transition hover:-translate-y-1 hover:shadow-lg focus-visible:outline-offset-4">
                <div className={`relative h-36 overflow-hidden bg-gradient-to-br ${city.palette}`}>
                  <div className="absolute -right-3 -top-5 h-24 w-24 rounded-full bg-white/40" />
                  <svg viewBox="0 0 240 100" className="absolute inset-x-0 bottom-0 h-28 w-full" aria-hidden="true">
                    <path d="M0 85 Q55 60 110 80 T240 70 V100 H0Z" fill="#6f927c" opacity=".35" />
                    <path d={city.skyline} fill="#315d4c" opacity=".88" />
                    <path d="M0 88 Q60 75 120 88 T240 82 V100 H0Z" fill="#172b46" opacity=".8" />
                  </svg>
                  <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-[#172b46]">{city.status === "published" ? "EXPLORE" : "UPCOMING"}</span>
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2"><div><h3 className="font-extrabold">{city.name}</h3><p className="mt-0.5 text-sm text-muted-foreground">{city.state}</p></div><span className="text-lg text-accent-text" aria-hidden="true">↗</span></div>
                  <p className="mt-3 text-xs font-semibold text-muted-foreground">{city.note}</p>
                  <p className="mt-2 text-xs text-muted-foreground">{city.approvedCount && city.approvedCount > 0 ? `${city.approvedCount} approved properties` : "No approved listing count published yet."}</p>
                </div>
              </Link>
            ))}
          </div>
          {homepageCities.length === 0 ? <p className="rounded-xl border border-dashed border-border bg-surface p-7 text-center text-sm text-muted-foreground">No destinations have been selected for the homepage yet. Please check back as our destination coverage grows.</p> : null}
          <p className="mt-4 text-xs text-muted-foreground">Administrators select and order homepage cities. System recommendations require administrator approval. Property counts come only from approved listing metrics.</p>
        </Container>
      </Section>

  );
}

export default function HomePage() {
  return (
    <>
      <section className="relative isolate min-h-[680px] overflow-hidden bg-brand-surface text-white sm:min-h-[720px]">
        <Image
          src="/images/homepage-hero.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="-z-20 object-cover object-[58%_center] sm:object-center"
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(12,27,48,0.88)_0%,rgba(18,39,66,0.70)_46%,rgba(18,39,66,0.28)_100%)]" />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-56 bg-gradient-to-t from-[#101f35]/65 to-transparent" />

        <Container className="relative flex min-h-[680px] flex-col justify-center py-16 sm:min-h-[720px] sm:py-20 lg:py-24">
          <div className="max-w-3xl">
            <p className="mb-5 inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.22em] text-[#E8C991]">
              <span aria-hidden="true" className="h-px w-8 bg-[#C9A66B]" />
              Discover accommodation across Nigeria
            </p>
            <Heading as="h1" size="display" className="max-w-3xl text-white drop-shadow-sm">
              Find places worth staying.
            </Heading>
            <Text size="body-lg" className="mt-5 max-w-2xl text-white/90 drop-shadow-sm">
              Discover hotels, serviced apartments, shortlets and other accommodation across Nigeria.
            </Text>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-white/90">
              <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="text-[#E8C991]">✓</span> Explore destinations</span>
              <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="text-[#E8C991]">✓</span> Compare property details</span>
              <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="text-[#E8C991]">✓</span> Contact providers directly</span>
            </div>
          </div>

          <div className="mt-10 w-full max-w-5xl rounded-2xl border border-white/70 bg-[#FFFEFC] p-4 text-[#252C35] shadow-[0_24px_70px_rgba(8,20,38,0.30)] sm:mt-12 sm:p-6">
            <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-base font-extrabold tracking-tight text-[#172B46]">Where would you like to stay?</p>
                <p className="mt-1 text-xs text-[#647184]">Search accommodation and contact the property to confirm current details.</p>
              </div>
              <span className="hidden text-[11px] font-bold uppercase tracking-[.14em] text-[#8A6B3D] sm:block">Find your next stay</span>
            </div>
            <form action="/search" method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.45fr_1.1fr_.8fr_.8fr_auto] lg:items-end">
              <label className="grid min-w-0 gap-1.5 text-xs font-bold text-[#39475A]" htmlFor="home-location">
                Location
                <span className="relative block">
                  <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#718096]">⌖</span>
                  <input id="home-location" name="q" type="search" placeholder="City, area or property" className="min-h-12 w-full rounded-lg border border-[#D7DCE3] bg-white pl-9 pr-3 text-sm font-normal text-[#252C35] outline-none transition placeholder:text-[#8993A1] focus:border-[#172B46] focus:ring-2 focus:ring-[#172B46]/15" />
                </span>
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-bold text-[#39475A]" htmlFor="home-category">
                Accommodation type
                <select id="home-category" name="category" defaultValue="" className="min-h-12 w-full rounded-lg border border-[#D7DCE3] bg-white px-3 text-sm font-normal text-[#252C35] outline-none transition focus:border-[#172B46] focus:ring-2 focus:ring-[#172B46]/15">
                  <option value="">All accommodation</option>
                  {accommodationCategories.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
                </select>
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-bold text-[#39475A]" htmlFor="home-min-price">
                Minimum price
                <input id="home-min-price" name="minPrice" inputMode="numeric" type="number" min="0" placeholder="₦ Min" className="min-h-12 w-full rounded-lg border border-[#D7DCE3] bg-white px-3 text-sm font-normal text-[#252C35] outline-none transition placeholder:text-[#8993A1] focus:border-[#172B46] focus:ring-2 focus:ring-[#172B46]/15" />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-bold text-[#39475A]" htmlFor="home-max-price">
                Maximum price
                <input id="home-max-price" name="maxPrice" inputMode="numeric" type="number" min="0" placeholder="₦ Max" className="min-h-12 w-full rounded-lg border border-[#D7DCE3] bg-white px-3 text-sm font-normal text-[#252C35] outline-none transition placeholder:text-[#8993A1] focus:border-[#172B46] focus:ring-2 focus:ring-[#172B46]/15" />
              </label>
              <button type="submit" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#C9A66B] px-5 text-sm font-extrabold text-[#172B46] shadow-sm transition hover:bg-[#D7B982] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#172B46] sm:col-span-2 lg:col-span-1">
                Search <span aria-hidden="true">→</span>
              </button>
            </form>
            <p className="mt-3 text-[11px] leading-5 text-[#647184]">No guest bookings or payments are processed on Hotelnearby. Prices and availability are confirmed directly with each property.</p>
          </div>
        </Container>
        <span className="sr-only">The hero photograph is an atmospheric hospitality image and does not represent a specific listed property.</span>
      </section>

      <Suspense fallback={<Section spacing="lg" className="pb-12 sm:pb-16"><Container><p className="text-sm text-muted-foreground">Loading selected destinations…</p></Container></Section>}><HomepageDestinationsSection /></Suspense>
      <PromotionRail types={["homepage", "featured"]} title="Featured accommodation" />

      <Section spacing="lg">
        <Container>
          <SectionIntro eyebrow="Find your kind of stay" title="Explore accommodation types" body="Different trips call for different places. Browse the accommodation style that suits your plans." href="/categories" linkLabel="View all categories" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map(([name, description, symbol]) => (
              <Link key={name} href={`/categories?type=${encodeURIComponent(name)}`} className="group relative flex min-h-56 flex-col overflow-hidden rounded-2xl border border-border bg-white p-5 shadow-[0_2px_12px_rgba(23,43,70,0.04)] transition duration-300 hover:-translate-y-1 hover:border-[#C9A66B] hover:shadow-[0_18px_38px_rgba(23,43,70,0.12)] focus-visible:outline-offset-4 sm:p-6">
                <div aria-hidden="true" className="absolute right-4 top-2 font-serif text-7xl leading-none text-[#E9EDF2] transition group-hover:text-[#E5D7BD]">{symbol}</div>
                <span className="relative text-[10px] font-extrabold uppercase tracking-[.2em] text-[#8A6B3D]">Explore category</span>
                <h3 className="relative mt-7 max-w-[14rem] font-extrabold tracking-tight text-[#172B46]">{name}</h3>
                <p className="relative mt-2 max-w-[17rem] text-sm leading-6 text-[#647184]">{description}</p>
                <span className="relative mt-auto inline-flex items-center pt-6 text-sm font-bold text-[#172B46]">Discover stays <span aria-hidden="true" className="ml-2 transition-transform group-hover:translate-x-1">→</span></span>
              </Link>
            ))}
          </div>
        </Container>
      </Section>

      <Section tone="muted" spacing="lg">
        <Container>
          <SectionIntro eyebrow="Recently added" title="Newly listed properties" body="Fresh accommodation listings will appear after provider submission and administrator approval." />
          <div className="rounded-xl border border-dashed border-border bg-background px-6 py-9 text-center">
            <Heading as="h3" size="h3">No approved listings to show yet</Heading>
            <Text tone="muted" className="mx-auto mt-2 max-w-xl">We will show real property information here when approved listings become available. Hotelnearby does not publish sample properties as if they were real.</Text>
            <Link href="/providers/register" className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-input-border px-5 text-sm font-bold hover:bg-surface-muted">Become a listing provider</Link>
          </div>
        </Container>
      </Section>

      <Section spacing="lg">
        <Container>
          <SectionIntro eyebrow="Beyond the stay" title="Nearby attractions and experiences" body="Discover attractions, restaurants, parks, shopping and useful local services around the destinations you are exploring." href="/nearby" linkLabel="Explore nearby places" />
          <div className="grid gap-4 md:grid-cols-3">
            {["Attractions & landmarks", "Food, culture & local spots", "Things to do"].map((item, i) => <div key={item} className="rounded-xl border border-border bg-surface p-5"><span className="text-xs font-extrabold uppercase tracking-wider text-accent-text">0{i + 1}</span><h3 className="mt-3 font-extrabold">{item}</h3><p className="mt-1 text-sm text-muted-foreground">Approved local discoveries will be added as reliable information becomes available.</p></div>)}
          </div>
        </Container>
      </Section>

      <Section tone="muted" spacing="lg">
        <Container>
          <SectionIntro eyebrow="Ideas for the journey" title="The Travel Journal" body="Destination guides, practical travel tips and local stories, reviewed before publication." href="/journal" linkLabel="Visit the journal" />
          <div className="rounded-xl border border-dashed border-border bg-background p-8 text-center"><Heading as="h3" size="h3">Stories are being prepared</Heading><Text tone="muted" className="mt-2">Our editorial team has not published any journal articles yet.</Text></div>
        </Container>
      </Section>

      <Section spacing="lg">
        <Container>
          <SectionIntro eyebrow="What is happening" title="Events and experiences" body="Find events and experiences that can help you make more of a visit." href="/events" linkLabel="See events" />
          <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center"><Heading as="h3" size="h3">No upcoming events published</Heading><Text tone="muted" className="mt-2">Verified event details will appear here after review. Hotelnearby does not sell event tickets.</Text></div>
        </Container>
      </Section>

      <Section tone="brand" spacing="lg">
        <Container className="grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
          <div><p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand-surface-accent">Stay in the know</p><Heading as="h2" size="h2" className="mt-2 text-white">Travel ideas, not inbox noise.</Heading><Text className="mt-2 max-w-2xl text-brand-surface-muted">Our newsletter will share destination inspiration and useful travel updates. Sign-up will open when the mailing and consent system is ready.</Text></div>
          <div className="rounded-lg border border-white/20 bg-white/10 px-5 py-4 text-sm text-brand-surface-muted"><p className="font-bold text-white">Newsletter registration is not open yet.</p><p className="mt-1">Consent, privacy information and unsubscribe controls will be provided before sign-up is enabled.</p><Link href="/privacy" className="mt-3 inline-flex font-bold text-brand-surface-accent underline underline-offset-4">Read our privacy notice</Link></div>
        </Container>
      </Section>

      <Section spacing="md">
        <Container>
          <SectionIntro eyebrow="Start with Kwara" title="Accommodation in Ilorin and Kwara" body="Explore published hotels, shortlets and serviced apartments when listings are available. Each property page shows the information currently supplied and approved for publication." />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {([ ["Hotels in Ilorin", "/accommodation/ilorin/hotels"], ["Shortlets in Ilorin", "/accommodation/ilorin/shortlets"], ["Serviced apartments in Ilorin", "/accommodation/ilorin/serviced-apartments"], ["Accommodation in Kwara", "/accommodation/kwara/hotels"] ] as const).map(([label, href]) => <Link key={href} href={href} className="rounded-xl border border-border bg-surface p-4 text-sm font-extrabold hover:border-accent hover:bg-surface-muted">{label} <span aria-hidden="true">→</span></Link>)}
          </div>
        </Container>
      </Section>

      <Section spacing="md">
        <Container className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div><Heading as="h2" size="h2">Have a place worth discovering?</Heading><Text tone="muted" className="mt-2 max-w-2xl">Introduce your accommodation to people exploring Nigeria. Listings are reviewed before they go public.</Text></div>
          <Link href="/providers/register" className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-lg bg-primary px-6 text-sm font-extrabold text-primary-foreground hover:bg-primary-hover">List your property <span aria-hidden="true" className="ml-2">→</span></Link>
        </Container>
      </Section>
    </>
  );
}
