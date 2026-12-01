import type { Metadata } from "next";
import Link from "next/link";
import { Container, Section } from "@/components/ui/container";
import { Heading, Text } from "@/components/ui/typography";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Compare properties | Hotelnearby",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ properties?: string }> };

export default async function ComparePage({ searchParams }: Props) {
  const params = await searchParams;
  const raw = (params.properties ?? "").trim();
  const slugs = raw
    ? Array.from(new Set(raw.split(",").map((s) => s.trim()).filter(Boolean))).slice(0, 4)
    : [];

  let properties: {
    id: string;
    name: string;
    slug: string;
    category: string;
    price_amount: number | null;
    price_basis: string | null;
    city_name: string | null;
    neighbourhood_name: string | null;
    bedrooms: number | null;
    bathrooms: number | null;
    guest_capacity: number | null;
    amenities: string[] | null;
    cover_image_url: string | null;
    verification_status: string | null;
  }[] = [];

  if (slugs.length > 0) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("public_property_search")
      .select(
        "id,name,slug,category,price_amount,price_basis,city_name,neighbourhood_name,bedrooms,bathrooms,guest_capacity,amenities,cover_image_url,verification_status",
      )
      .in("slug", slugs)
      .limit(4);
    properties = data ?? [];
    // Preserve requested order
    const order = new Map(slugs.map((s, i) => [s, i]));
    properties.sort((a, b) => (order.get(a.slug) ?? 99) - (order.get(b.slug) ?? 99));
  }

  const money = (amount: number | null, basis: string | null) => {
    if (amount === null) return "Price not supplied";
    const formatted = new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      maximumFractionDigits: 0,
    }).format(amount);
    return basis ? `${formatted} / ${basis}` : formatted;
  };

  return (
    <>
      <Section spacing="md">
        <Container>
          <Heading as="h1" size="display">
            Compare properties
          </Heading>
          <Text tone="muted" className="mt-2">
            Side-by-side comparison of published accommodation details. Hotelnearby does not process bookings.
          </Text>
        </Container>
      </Section>
      <Section spacing="lg">
        <Container>
          {properties.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center">
              <p className="text-sm text-muted-foreground">
                No valid properties were provided. Open a comparison from My travel or add properties from listing pages.
              </p>
              <Link href="/my-travel" className="mt-3 inline-flex text-sm font-bold text-accent-text underline">
                Go to My travel
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="p-3 font-bold">Feature</th>
                    {properties.map((p) => (
                      <th key={p.id} className="p-3 font-bold">
                        <Link href={`/properties/${p.slug}`} className="hover:underline">
                          {p.name}
                        </Link>
                        {p.verification_status === "verified" ? (
                          <span className="mt-1 block text-xs font-normal text-emerald-700">Verified</span>
                        ) : null}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    [
                      "Location",
                      (p: (typeof properties)[0]) =>
                        [p.neighbourhood_name, p.city_name].filter(Boolean).join(", ") || "—",
                    ],
                    ["Category", (p: (typeof properties)[0]) => p.category || "—"],
                    ["Price", (p: (typeof properties)[0]) => money(p.price_amount, p.price_basis)],
                    ["Bedrooms", (p: (typeof properties)[0]) => (p.bedrooms != null ? String(p.bedrooms) : "—")],
                    ["Bathrooms", (p: (typeof properties)[0]) => (p.bathrooms != null ? String(p.bathrooms) : "—")],
                    [
                      "Guest capacity",
                      (p: (typeof properties)[0]) => (p.guest_capacity != null ? String(p.guest_capacity) : "—"),
                    ],
                    [
                      "Amenities",
                      (p: (typeof properties)[0]) =>
                        (p.amenities && p.amenities.length > 0
                          ? p.amenities.slice(0, 10).join(", ")
                          : "—") + (p.amenities && p.amenities.length > 10 ? "…" : ""),
                    ],
                  ].map(([label, fn]) => (
                    <tr key={label as string} className="border-b border-border/60">
                      <td className="p-3 font-semibold text-muted-foreground">{label as string}</td>
                      {properties.map((p) => (
                        <td key={p.id} className="p-3">
                          {(fn as (p: (typeof properties)[0]) => string)(p)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
