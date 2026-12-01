"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { VisitorProperty } from "./types";
import { VISITOR_STORAGE_KEY } from "./types";
import { haversineDistanceKm, MAX_COMPARISON_PROPERTIES, calculateAccommodationTotal, splitGroupCost } from "./rules";

type Store = {
  catalogue: VisitorProperty[];
  saved: { id: string; list: string }[];
  recent: VisitorProperty[];
  compare: VisitorProperty[];
  checklists: string[];
  expenses: { label: string; amount: number }[];
};
const empty: Store = { catalogue: [], saved: [], recent: [], compare: [], checklists: [], expenses: [] };

const checklistItems = [
  "Confirm property price and availability directly",
  "Check transport options and arrival time",
  "Save booking or enquiry confirmations",
  "Pack identification and essential documents",
  "Pack medication and personal essentials",
  "Check weather and suitable clothing",
  "Share your itinerary with a trusted contact",
  "Confirm check-in and check-out arrangements",
];

const money = (value: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);

function readStore(): Store {
  try {
    const raw = localStorage.getItem(VISITOR_STORAGE_KEY);
    return raw ? { ...empty, ...JSON.parse(raw) } : empty;
  } catch {
    return empty;
  }
}
function writeStore(value: Store) {
  localStorage.setItem(VISITOR_STORAGE_KEY, JSON.stringify(value));
}

function PropertyCard({
  property,
  onRemove,
  removeLabel = "Remove",
}: {
  property: VisitorProperty;
  onRemove?: () => void;
  removeLabel?: string;
}) {
  return (
    <article className="flex flex-col rounded-xl border border-border bg-background p-3">
      <Link href={`/properties/${property.slug}`} className="flex min-w-0 items-start gap-3 hover:opacity-90">
        {property.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={property.image} alt="" className="size-20 shrink-0 rounded-lg object-cover" />
        ) : (
          <div className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-2xl">⌂</div>
        )}
        <span className="min-w-0 flex-1">
          <strong className="block truncate text-sm font-extrabold">{property.name}</strong>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
            {[property.neighbourhood, property.city].filter(Boolean).join(", ") || "Location not supplied"}
          </span>
          <span className="mt-1 block text-sm font-bold text-primary">
            {property.price === null
              ? "Price not supplied"
              : `${money(property.price)}${property.priceBasis ? ` / ${property.priceBasis}` : ""}`}
          </span>
          <span className="mt-1 block text-xs text-muted-foreground">
            {[
              property.bedrooms != null ? `${property.bedrooms} bed` : null,
              property.bathrooms != null ? `${property.bathrooms} bath` : null,
              property.guests != null ? `Up to ${property.guests}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
      </Link>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          className="mt-3 self-start rounded-md border border-input-border px-2.5 py-1 text-xs font-bold hover:bg-surface-muted"
        >
          {removeLabel}
        </button>
      ) : null}
    </article>
  );
}

type EnquiryRow = {
  id: string;
  property_id: string;
  sender_name: string;
  sender_contact: string;
  message: string;
  status: string;
  created_at: string;
  properties?: { name: string; slug: string } | null;
};

export function TravelToolsDashboard() {
  const [store, setStore] = useState<Store>(empty);
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState(false);
  const [tab, setTab] = useState<"saved" | "recent" | "compare" | "enquiries" | "tools">("saved");
  const [nights, setNights] = useState(2);
  const [guests, setGuests] = useState(2);
  const [groupSize, setGroupSize] = useState(4);
  const [originLat, setOriginLat] = useState("");
  const [originLon, setOriginLon] = useState("");
  const [expenseLabel, setExpenseLabel] = useState("Transport");
  const [expenseAmount, setExpenseAmount] = useState(0);
  const [checklist, setChecklist] = useState<string[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRow[]>([]);
  const [shareUrl, setShareUrl] = useState("");

  useEffect(() => {
    const local = readStore();
    setStore(local);
    setChecklist(local.checklists);
    setReady(true);

    void fetch("/api/visitor-tools")
      .then(async (r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.authenticated) return;
        setAccount(true);
        const mapped: VisitorProperty[] = (data.properties ?? []).map((p: any) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          category: p.category,
          city: p.city_name,
          neighbourhood: p.neighbourhood_name,
          price: p.price_amount === null ? null : Number(p.price_amount),
          priceBasis: p.price_basis,
          image: p.cover_image_url,
          bedrooms: p.bedrooms,
          bathrooms: p.bathrooms,
          guests: p.guest_capacity,
          amenities: p.amenities ?? [],
          features: p.features ?? [],
          latitude: p.latitude,
          longitude: p.longitude,
        }));
        const map = new Map<string, VisitorProperty>(mapped.map((p) => [p.id, p]));
        const saved = (data.saved ?? []).map((s: any) => ({ id: s.property_id, list: s.list_name }));
        const recent = (data.recent ?? []).map((s: any) => map.get(s.property_id)).filter(Boolean) as VisitorProperty[];
        const compare = (data.compare ?? []).map((id: string) => map.get(id)).filter(Boolean) as VisitorProperty[];
        const merged = {
          ...readStore(),
          catalogue: mapped,
          saved,
          recent: recent.length ? recent : local.recent,
          compare: compare.length ? compare : local.compare,
        };
        setStore(merged);
        setChecklist(merged.checklists);
        writeStore(merged);
      })
      .catch(() => undefined);

    // Load visitor enquiry history when signed in
    void fetch("/api/visitor-enquiries")
      .then(async (r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.enquiries) setEnquiries(data.enquiries);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (ready) writeStore({ ...store, checklists: checklist });
  }, [store, checklist, ready]);

  const savedProperties = useMemo(() => {
    return store.saved
      .map(
        (item) =>
          store.catalogue.find((p) => p.id === item.id) ??
          store.recent.find((p) => p.id === item.id) ??
          store.compare.find((p) => p.id === item.id),
      )
      .filter((p): p is VisitorProperty => Boolean(p));
  }, [store]);

  const recentProperties = store.recent;
  const compareProperties = store.compare;

  function removeSaved(id: string) {
    const next = { ...store, saved: store.saved.filter((s) => s.id !== id) };
    setStore(next);
    writeStore(next);
    void fetch("/api/visitor-tools", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "unsave", propertyId: id, listName: "Saved" }),
    });
  }

  function removeCompare(id: string) {
    const next = { ...store, compare: store.compare.filter((p) => p.id !== id) };
    setStore(next);
    writeStore(next);
    void fetch("/api/visitor-tools", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "uncompare", propertyId: id }),
    });
  }

  function clearRecent() {
    const next = { ...store, recent: [] };
    setStore(next);
    writeStore(next);
    void fetch("/api/visitor-tools", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "clear_recent" }),
    });
  }

  function clearCompare() {
    const ids = store.compare.map((p) => p.id);
    const next = { ...store, compare: [] };
    setStore(next);
    writeStore(next);
    ids.forEach((id) => {
      void fetch("/api/visitor-tools", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "uncompare", propertyId: id }),
      });
    });
  }

  function buildShareComparison() {
    if (compareProperties.length === 0) {
      setShareUrl("");
      return;
    }
    const slugs = compareProperties.map((p) => p.slug).join(",");
    const url = `${typeof window !== "undefined" ? window.location.origin : ""}/compare?properties=${encodeURIComponent(slugs)}`;
    setShareUrl(url);
    void navigator.clipboard?.writeText(url).catch(() => undefined);
  }

  const origin =
    originLat && originLon
      ? { latitude: Number(originLat), longitude: Number(originLon) }
      : null;

  const tabs = [
    { id: "saved" as const, label: `Saved (${savedProperties.length})` },
    { id: "recent" as const, label: `Recently viewed (${recentProperties.length})` },
    { id: "compare" as const, label: `Compare (${compareProperties.length}/${MAX_COMPARISON_PROPERTIES})` },
    { id: "enquiries" as const, label: `My enquiries (${enquiries.length})` },
    { id: "tools" as const, label: "Planning tools" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-10 rounded-lg px-3 text-sm font-bold ${
              tab === t.id ? "bg-primary text-primary-foreground" : "border border-input-border hover:bg-surface-muted"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!account && (
        <p className="rounded-lg border border-dashed border-border bg-surface-muted/40 px-4 py-3 text-sm text-muted-foreground">
          You are using this device only.{" "}
          <Link href="/sign-in" className="font-bold text-accent-text underline">
            Sign in
          </Link>{" "}
          to sync saved properties, recently viewed and comparisons across devices.
        </p>
      )}

      {tab === "saved" && (
        <section>
          <h2 className="text-lg font-extrabold">Saved properties</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Favourites and named wishlists. Unavailable or unpublished listings are hidden automatically.
          </p>
          {savedProperties.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-border p-8 text-center">
              <p className="text-sm text-muted-foreground">No saved properties yet.</p>
              <Link href="/search" className="mt-3 inline-flex text-sm font-bold text-accent-text underline">
                Browse accommodation
              </Link>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {savedProperties.map((p) => (
                <PropertyCard key={p.id} property={p} onRemove={() => removeSaved(p.id)} removeLabel="Remove from saved" />
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "recent" && (
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold">Recently viewed</h2>
              <p className="mt-1 text-sm text-muted-foreground">Most recent first. Up to 30 properties are kept.</p>
            </div>
            {recentProperties.length > 0 && (
              <button
                type="button"
                onClick={clearRecent}
                className="min-h-9 rounded-lg border border-input-border px-3 text-xs font-bold hover:bg-surface-muted"
              >
                Clear history
              </button>
            )}
          </div>
          {recentProperties.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-border p-8 text-center">
              <p className="text-sm text-muted-foreground">You have not viewed any listings yet.</p>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recentProperties.map((p) => (
                <PropertyCard key={p.id} property={p} />
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "compare" && (
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold">Compare properties</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Compare up to {MAX_COMPARISON_PROPERTIES} properties side by side. Location, category, price, rooms, capacity and amenities.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {compareProperties.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={buildShareComparison}
                    className="min-h-9 rounded-lg border border-input-border px-3 text-xs font-bold hover:bg-surface-muted"
                  >
                    Copy shareable link
                  </button>
                  <button
                    type="button"
                    onClick={clearCompare}
                    className="min-h-9 rounded-lg border border-input-border px-3 text-xs font-bold hover:bg-surface-muted"
                  >
                    Clear comparison
                  </button>
                </>
              )}
            </div>
          </div>
          {shareUrl && (
            <p className="mt-2 text-xs text-muted-foreground">
              Link copied: <span className="break-all font-mono">{shareUrl}</span>
            </p>
          )}
          {compareProperties.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-border p-8 text-center">
              <p className="text-sm text-muted-foreground">
                Add properties to compare from any listing page (up to {MAX_COMPARISON_PROPERTIES}).
              </p>
              <Link href="/search" className="mt-3 inline-flex text-sm font-bold text-accent-text underline">
                Find properties
              </Link>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="p-3 font-bold">Feature</th>
                    {compareProperties.map((p) => (
                      <th key={p.id} className="p-3 font-bold">
                        <Link href={`/properties/${p.slug}`} className="hover:underline">
                          {p.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeCompare(p.id)}
                          className="mt-1 block text-xs font-normal text-muted-foreground hover:text-foreground"
                        >
                          Remove
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Location", (p: VisitorProperty) => [p.neighbourhood, p.city].filter(Boolean).join(", ") || "—"],
                    ["Category", (p: VisitorProperty) => p.category || "—"],
                    [
                      "Price",
                      (p: VisitorProperty) =>
                        p.price === null ? "Not supplied" : `${money(p.price)}${p.priceBasis ? ` / ${p.priceBasis}` : ""}`,
                    ],
                    ["Bedrooms", (p: VisitorProperty) => (p.bedrooms != null ? String(p.bedrooms) : "—")],
                    ["Bathrooms", (p: VisitorProperty) => (p.bathrooms != null ? String(p.bathrooms) : "—")],
                    ["Guest capacity", (p: VisitorProperty) => (p.guests != null ? String(p.guests) : "—")],
                    [
                      "Amenities",
                      (p: VisitorProperty) =>
                        (p.amenities && p.amenities.length > 0 ? p.amenities.slice(0, 8).join(", ") : "—") +
                        (p.amenities && p.amenities.length > 8 ? "…" : ""),
                    ],
                  ].map(([label, fn]) => (
                    <tr key={label as string} className="border-b border-border/60">
                      <td className="p-3 font-semibold text-muted-foreground">{label as string}</td>
                      {compareProperties.map((p) => (
                        <td key={p.id} className="p-3">
                          {(fn as (p: VisitorProperty) => string)(p)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "enquiries" && (
        <section>
          <h2 className="text-lg font-extrabold">My enquiries</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Messages you have sent to properties. Enquiries are not reservations. Sign in before submitting to keep a history here.
          </p>
          {!account ? (
            <div className="mt-6 rounded-xl border border-dashed border-border p-8 text-center">
              <p className="text-sm text-muted-foreground">Sign in to view enquiry history linked to your account.</p>
              <Link href="/sign-in" className="mt-3 inline-flex text-sm font-bold text-accent-text underline">
                Sign in
              </Link>
            </div>
          ) : enquiries.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-border p-8 text-center">
              <p className="text-sm text-muted-foreground">You have not sent any enquiries yet.</p>
            </div>
          ) : (
            <div className="mt-4 grid gap-3">
              {enquiries.map((e) => (
                <article key={e.id} className="rounded-xl border border-border bg-surface p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-extrabold">
                        {e.properties?.name ? (
                          <Link href={`/properties/${e.properties.slug}`} className="hover:underline">
                            {e.properties.name}
                          </Link>
                        ) : (
                          "Property"
                        )}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {new Date(e.created_at).toLocaleString("en-NG")} · Status: {e.status}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm">{e.message}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "tools" && (
        <section className="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-lg font-extrabold">Stay cost estimate</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Uses only published night/day prices from properties in your comparison. Other bases are not multiplied.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <label className="grid gap-1 text-sm font-semibold">
                Nights
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={nights}
                  onChange={(e) => setNights(Number(e.target.value) || 1)}
                  className="min-h-10 w-24 rounded-lg border border-input-border bg-background px-3"
                />
              </label>
              <label className="grid gap-1 text-sm font-semibold">
                Guests (reference)
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value) || 1)}
                  className="min-h-10 w-24 rounded-lg border border-input-border bg-background px-3"
                />
              </label>
            </div>
            <ul className="mt-4 space-y-2 text-sm">
              {compareProperties.map((p) => {
                const total = calculateAccommodationTotal(p.price, p.priceBasis, nights);
                return (
                  <li key={p.id} className="flex justify-between gap-3 border-b border-border/50 py-2">
                    <span className="truncate">{p.name}</span>
                    <span className="font-bold tabular-nums">
                      {total === null ? "Not calculable from published price" : money(total)}
                    </span>
                  </li>
                );
              })}
              {compareProperties.length === 0 && (
                <li className="text-muted-foreground">Add properties to your comparison to estimate stay costs.</li>
              )}
            </ul>
          </div>

          <div>
            <h2 className="text-lg font-extrabold">Group cost split</h2>
            <p className="mt-1 text-sm text-muted-foreground">Equal arithmetic split only. Does not assign rooms.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <label className="grid gap-1 text-sm font-semibold">
                Total (₦)
                <input
                  type="number"
                  min={0}
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(Number(e.target.value) || 0)}
                  className="min-h-10 w-32 rounded-lg border border-input-border bg-background px-3"
                />
              </label>
              <label className="grid gap-1 text-sm font-semibold">
                Travellers
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={groupSize}
                  onChange={(e) => setGroupSize(Number(e.target.value) || 1)}
                  className="min-h-10 w-24 rounded-lg border border-input-border bg-background px-3"
                />
              </label>
            </div>
            <p className="mt-3 text-sm">
              Per person:{" "}
              <strong className="tabular-nums">
                {splitGroupCost(expenseAmount, groupSize) === null
                  ? "—"
                  : money(splitGroupCost(expenseAmount, groupSize)!)}
              </strong>
            </p>
          </div>

          <div>
            <h2 className="text-lg font-extrabold">Straight-line distance</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Haversine distance from coordinates you enter to published property coordinates. Not driving distance.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <label className="grid gap-1 text-sm font-semibold">
                Latitude
                <input
                  value={originLat}
                  onChange={(e) => setOriginLat(e.target.value)}
                  placeholder="e.g. 8.5"
                  className="min-h-10 w-32 rounded-lg border border-input-border bg-background px-3"
                />
              </label>
              <label className="grid gap-1 text-sm font-semibold">
                Longitude
                <input
                  value={originLon}
                  onChange={(e) => setOriginLon(e.target.value)}
                  placeholder="e.g. 4.55"
                  className="min-h-10 w-32 rounded-lg border border-input-border bg-background px-3"
                />
              </label>
            </div>
            <ul className="mt-4 space-y-2 text-sm">
              {compareProperties.map((p) => {
                const dist =
                  origin && p.latitude != null && p.longitude != null
                    ? haversineDistanceKm(origin, { latitude: p.latitude, longitude: p.longitude })
                    : null;
                return (
                  <li key={p.id} className="flex justify-between gap-3 border-b border-border/50 py-2">
                    <span className="truncate">{p.name}</span>
                    <span className="tabular-nums">{dist === null ? "—" : `${dist.toFixed(1)} km`}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <h2 className="text-lg font-extrabold">Travel checklist</h2>
            <ul className="mt-3 space-y-2">
              {checklistItems.map((item) => {
                const checked = checklist.includes(item);
                return (
                  <li key={item}>
                    <label className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setChecklist((prev) => (checked ? prev.filter((i) => i !== item) : [...prev, item]))
                        }
                        className="mt-0.5"
                      />
                      <span className={checked ? "text-muted-foreground line-through" : ""}>{item}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
