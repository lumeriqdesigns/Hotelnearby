import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Container, Section } from "@/components/ui/container";
import { Heading, Text } from "@/components/ui/typography";
import { getPublicDestinationBySlug, getDestinationProperties, getPublicNeighbourhoods } from "@/features/destinations/queries";
import { getPublicEnv } from "@/lib/env/public";

type Props = { params: Promise<{ slug: string; neighbourhoodSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, neighbourhoodSlug } = await params;
  const neighbourhoods = await getPublicNeighbourhoods(slug);
  const neighbourhood = neighbourhoods.find((n) => n.slug === neighbourhoodSlug);
  if (!neighbourhood) return { title: "Neighbourhood not found", robots: { index: false, follow: false } };
  return {
    title: `${neighbourhood.name}, ${neighbourhood.city_name} – Neighbourhood`,
    description: `Explore ${neighbourhood.name} in ${neighbourhood.city_name}, ${neighbourhood.state_name}. View approved accommodation and local context when available.`,
    alternates: { canonical: `${getPublicEnv().siteUrl}/destinations/${slug}/neighbourhoods/${neighbourhoodSlug}` },
    robots: { index: false, follow: true },
  };
}

export default async function NeighbourhoodPage({ params }: Props) {
  const { slug, neighbourhoodSlug } = await params;
  const [destination, neighbourhoods] = await Promise.all([
    getPublicDestinationBySlug(slug),
    getPublicNeighbourhoods(slug),
  ]);
  const neighbourhood = neighbourhoods.find((n) => n.slug === neighbourhoodSlug);
  if (!destination || destination.publicationStatus !== "published" || !neighbourhood) notFound();

  const properties = await getDestinationProperties(destination.id, slug, 12);
  // Prefer properties that mention this neighbourhood when data is available
  const neighbourhoodProperties = properties.filter(
    (p) => p.neighbourhoodName && p.neighbourhoodName.toLowerCase() === neighbourhood.name.toLowerCase(),
  );
  const displayProperties = neighbourhoodProperties.length > 0 ? neighbourhoodProperties : properties.slice(0, 6);

  return (
    <>
      <Section spacing="md">
        <Container>
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Destinations", href: "/destinations" },
              { label: neighbourhood.city_name, href: `/destinations/${slug}` },
              { label: neighbourhood.name },
            ]}
          />
          <div className="mt-7 max-w-3xl">
            <p className="mb-2 text-xs font-extrabold uppercase tracking-[.18em] text-accent-text">
              Neighbourhood · {neighbourhood.state_name}
            </p>
            <Heading as="h1" size="display">
              {neighbourhood.name}
            </Heading>
            <Text tone="muted" className="mt-3">
              Part of {neighbourhood.city_name}. Hotelnearby shows only approved accommodation and published local
              information. Thin or empty neighbourhood pages are not promoted as complete guides.
            </Text>
          </div>
        </Container>
      </Section>
      <Section spacing="lg">
        <Container>
          <Heading as="h2" size="h2">
            Accommodation near {neighbourhood.name}
          </Heading>
          <Text tone="muted" className="mt-1">
            {neighbourhoodProperties.length > 0
              ? "Listings associated with this neighbourhood."
              : "No neighbourhood-tagged listings yet. Showing recent approved stays in the parent city instead."}
          </Text>
          {displayProperties.length === 0 ? (
            <p className="mt-6 rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
              No approved properties are currently available for this area.
            </p>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {displayProperties.map((property) => (
                <Link
                  key={property.id}
                  href={`/properties/${property.slug}`}
                  className="rounded-xl border border-border bg-surface p-4 hover:border-accent"
                >
                  <h3 className="font-extrabold">{property.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {[property.neighbourhoodName, property.cityName].filter(Boolean).join(", ")}
                  </p>
                  <p className="mt-2 text-sm font-bold text-primary">
                    {property.priceAmount === null
                      ? "Price not supplied"
                      : new Intl.NumberFormat("en-NG", {
                          style: "currency",
                          currency: "NGN",
                          maximumFractionDigits: 0,
                        }).format(property.priceAmount) +
                        (property.priceBasis ? ` / ${property.priceBasis}` : "")}
                  </p>
                </Link>
              ))}
            </div>
          )}
          <div className="mt-10">
            <Link href={`/destinations/${slug}`} className="text-sm font-bold text-accent-text underline">
              ← Back to {neighbourhood.city_name}
            </Link>
          </div>
        </Container>
      </Section>
    </>
  );
}
