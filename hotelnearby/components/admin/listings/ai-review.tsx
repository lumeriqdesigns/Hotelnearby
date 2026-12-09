'use client';
import { useState } from 'react';
import { AIAssist } from '@/components/ai/AIAssist';
export function ListingAIReview({ listing }: { listing: { title: string; description: string | null; type: string; town: string; amenities: string[]; priceFrom: number | null; priceTo: number | null } }) {
 const [flags, setFlags] = useState('');
 return <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4"><div><h2 className="font-semibold text-ink">AI quality flags</h2><p className="mt-1 text-xs leading-5 text-ink/65">AI can flag possible concerns for a human reviewer. It does not decide whether a listing is approved or rejected.</p></div><div className="mt-3"><AIAssist feature="admin_listing_review" label="Check listing quality" content={JSON.stringify(listing)} onAccept={setFlags}/></div>{flags&&<div className="mt-3 whitespace-pre-wrap rounded-xl bg-white p-3 text-sm leading-6 text-ink">{flags}</div>}</section>;
}
