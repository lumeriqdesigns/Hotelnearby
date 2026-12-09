'use client';
import { AIAssist } from '@/components/ai/AIAssist';
import { FIXED_AMENITIES } from '@/lib/listings/schemas';
export function AIAssistSlot({ value, onAccept, context }: {
 field: 'description'; value: string; onAccept: (value: string) => void;
 context: { title: string; town: string; type: string; amenities: string[]; priceFrom: string; priceTo: string; photoCount: number };
}) {
 const listingData = JSON.stringify({ ...context, providerNotes: value, fixedAmenities: FIXED_AMENITIES });
 return <div className="mt-3 flex flex-wrap items-center gap-2">
  <AIAssist feature="provider_listing_description" label="Write description" content={listingData} onAccept={onAccept} />
  <AIAssist feature="provider_improve_text" label="Improve my text" content={value} onAccept={onAccept} disabled={!value.trim()} />
  <AIAssist feature="provider_listing_check" label="Check my listing" content={JSON.stringify({ ...context, description: value, photoCount: context.photoCount })} disabled={!value.trim() && !context.title.trim()} />
 </div>;
}
