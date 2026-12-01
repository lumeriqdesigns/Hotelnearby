import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getPublicEnv } from "@/lib/env/public";


export type HomepageDestination = {
  id: string;
  name: string;
  slug: string;
  stateName: string;
  stateSlug: string;
  publicationStatus: string;
  approvedPropertyCount: number;
};

/** Returns null when Supabase is not configured/unavailable, and [] when admin selected no cities. */
export async function getPublicHomepageDestinations(): Promise<HomepageDestination[] | null> {
  const env = getPublicEnv();
  if (!env.supabaseUrl || !env.supabaseAnonKey) return null;
  try {
    const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase
      .from("homepage_destination_cards")
      .select("id,name,slug,state_name,state_slug,publication_status,approved_property_count")
      .order("display_order", { ascending: true });
    if (error) return null;
    return (data ?? []).map((destination) => ({
      id: destination.id,
      name: destination.name,
      slug: destination.slug,
      stateName: destination.state_name,
      stateSlug: destination.state_slug,
      publicationStatus: destination.publication_status,
      approvedPropertyCount: destination.approved_property_count,
    }));
  } catch {
    return null;
  }
}

export type PublicDestination = {
  id: string;
  name: string;
  slug: string;
  stateName: string;
  stateSlug: string;
  publicationStatus: string;
  editorialSummary: string;
  approvedPropertyCount: number;
  visitorInformation: Record<string, string>;
  transportInformation: Record<string, string>;
  neighbourhoods: string[];
  landmarks: string[];
  contentItems: { type: string; title: string; summary: string }[];
};

/** Public, RLS-governed lookup. It never uses a service-role key. */
export async function getPublicDestinationBySlug(slug: string): Promise<PublicDestination | null> {
  try {
    const env = getPublicEnv();
    if (!env.supabaseUrl || !env.supabaseAnonKey) return null;

    const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: route, error: routeError } = await supabase
      .from("public_destination_routes")
      .select("id,name,slug,state_name,state_slug,publication_status,approved_property_count")
      .eq("slug", slug)
      .maybeSingle();
    if (routeError || !route) return null;

    // Selected upcoming destinations get a safe placeholder only; draft editorial data stays private.
    if (route.publication_status !== "published") {
      return {
        id: route.id,
        name: route.name,
        slug: route.slug,
        stateName: route.state_name,
        stateSlug: route.state_slug,
        publicationStatus: route.publication_status,
        editorialSummary: "",
        approvedPropertyCount: route.approved_property_count ?? 0,
        visitorInformation: {},
        transportInformation: {},
        neighbourhoods: [],
        landmarks: [],
        contentItems: [],
      };
    }

    const [{ data: profile, error: profileError }, { data: neighbourhoodRows }, { data: contentItems }] = await Promise.all([
      supabase.from("destination_profiles").select("editorial_summary,visitor_information,transport_information").eq("location_id", route.id).maybeSingle(),
      supabase.from("location_nodes").select("id,name").eq("parent_id", route.id).eq("level", "neighbourhood").eq("is_active", true),
      supabase.from("destination_content_items").select("content_type,title,summary").eq("location_id", route.id).eq("publication_status", "published").eq("verification_status", "verified"),
    ]);
    if (profileError || !profile) return null;
    const neighbourhoodIds = (neighbourhoodRows ?? []).map((item) => item.id);
    const { data: landmarkRows } = neighbourhoodIds.length
      ? await supabase.from("location_nodes").select("name").eq("level", "landmark").eq("is_active", true).in("parent_id", [route.id, ...neighbourhoodIds])
      : await supabase.from("location_nodes").select("name").eq("level", "landmark").eq("parent_id", route.id).eq("is_active", true);
    return {
      id: route.id,
      name: route.name,
      slug: route.slug,
      stateName: route.state_name,
      stateSlug: route.state_slug,
      publicationStatus: route.publication_status,
      editorialSummary: profile.editorial_summary,
      approvedPropertyCount: route.approved_property_count ?? 0,
      visitorInformation: (profile.visitor_information ?? {}) as Record<string, string>,
      transportInformation: (profile.transport_information ?? {}) as Record<string, string>,
      neighbourhoods: (neighbourhoodRows ?? []).map((item) => item.name),
      landmarks: (landmarkRows ?? []).map((item) => item.name),
      contentItems: (contentItems ?? []).map((item) => ({ type: item.content_type, title: item.title, summary: item.summary })),
    };
  } catch {
    return null;
  }
}

export type DestinationPropertyCard = {
  id: string;
  name: string;
  slug: string;
  category: string;
  priceAmount: number | null;
  priceBasis: string | null;
  coverImageUrl: string | null;
  cityName: string | null;
  neighbourhoodName: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  guestCapacity: number | null;
  verificationStatus: string | null;
};

/** Approved active properties for a destination city. Returns [] when none exist. */
export async function getDestinationProperties(
  locationId: string,
  citySlug?: string,
  limit = 12,
): Promise<DestinationPropertyCard[]> {
  try {
    const env = getPublicEnv();
    if (!env.supabaseUrl || !env.supabaseAnonKey) return [];
    const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.rpc("list_public_properties_for_location", {
      p_location_id: locationId,
      p_city_slug: citySlug ?? null,
      p_limit: limit,
    });
    if (error || !data) return [];
    return (data as any[]).map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      category: row.category,
      priceAmount: row.price_amount === null ? null : Number(row.price_amount),
      priceBasis: row.price_basis,
      coverImageUrl: row.cover_image_url,
      cityName: row.city_name,
      neighbourhoodName: row.neighbourhood_name,
      bedrooms: row.bedrooms,
      bathrooms: row.bathrooms,
      guestCapacity: row.guest_capacity,
      verificationStatus: row.verification_status,
    }));
  } catch {
    return [];
  }
}

export type DestinationDiscoveryItem = {
  locationId: string;
  name: string;
  slug: string;
  stateName: string;
  stateSlug: string;
  publicationStatus: string;
  approvedPropertyCount: number;
  reviewedLocalContentCount: number;
  featured: boolean;
  publishedAt: string | null;
};

/** Destination discovery feed: published first, then featured/upcoming with real counts only. */
export async function getDestinationDiscovery(options?: {
  stateSlug?: string;
  query?: string;
  limit?: number;
}): Promise<DestinationDiscoveryItem[]> {
  try {
    const env = getPublicEnv();
    if (!env.supabaseUrl || !env.supabaseAnonKey) return [];
    const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    let q = supabase
      .from("destination_discovery_summary")
      .select(
        "location_id,name,slug,state_name,state_slug,publication_status,approved_property_count,reviewed_local_content_count,featured,published_at,display_order",
      )
      .order("publication_status", { ascending: true })
      .order("featured", { ascending: false })
      .order("display_order", { ascending: true })
      .limit(options?.limit ?? 60);
    if (options?.stateSlug) q = q.eq("state_slug", options.stateSlug);
    const { data, error } = await q;
    if (error || !data) return [];
    const query = (options?.query ?? "").trim().toLowerCase();
    return (data as any[])
      .filter((row) => {
        if (!query) return true;
        return `${row.name} ${row.state_name}`.toLowerCase().includes(query);
      })
      .map((row) => ({
        locationId: row.location_id,
        name: row.name,
        slug: row.slug,
        stateName: row.state_name,
        stateSlug: row.state_slug,
        publicationStatus: row.publication_status,
        approvedPropertyCount: row.approved_property_count ?? 0,
        reviewedLocalContentCount: row.reviewed_local_content_count ?? 0,
        featured: Boolean(row.featured),
        publishedAt: row.published_at,
      }));
  } catch {
    return [];
  }
}

export type CityDirectoryCounts = {
  attractionsCount: number;
  businessesCount: number;
  eventsCount: number;
};

export async function getCityDirectoryCounts(citySlug: string): Promise<CityDirectoryCounts> {
  const empty = { attractionsCount: 0, businessesCount: 0, eventsCount: 0 };
  try {
    const env = getPublicEnv();
    if (!env.supabaseUrl || !env.supabaseAnonKey) return empty;
    const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase
      .from("city_directory_counts")
      .select("attractions_count,businesses_count,events_count")
      .eq("city_slug", citySlug)
      .maybeSingle();
    if (error || !data) return empty;
    return {
      attractionsCount: data.attractions_count ?? 0,
      businessesCount: data.businesses_count ?? 0,
      eventsCount: data.events_count ?? 0,
    };
  } catch {
    return empty;
  }
}

export async function getPublicNeighbourhoods(citySlug: string) {
  try {
    const env = getPublicEnv();
    if (!env.supabaseUrl || !env.supabaseAnonKey) return [];
    const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase
      .from("public_neighbourhood_routes")
      .select("id,name,slug,city_name,city_slug,state_name,state_slug")
      .eq("city_slug", citySlug)
      .order("name");
    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}
