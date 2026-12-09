/** Curated public facts only. Dynamic prices and contacts are read from Supabase. */
export const CHAT_LAUNCH_TOWNS = ['Ilorin', 'Offa', 'Omu-Aran'] as const;
export const CHAT_KNOWLEDGE = {
  pricing: 'Hotelnearby is a discovery platform. Guests can browse and contact properties without paying Hotelnearby or making a booking through the assistant. Provider listing plans and prices are managed in the live plans table. Never quote a price unless it is returned by the plans table.',
  how_it_works_for_guests: 'Guests can browse public accommodation listings, compare the details shown, open a listing page and send an enquiry directly to the property. An enquiry is not a confirmed booking. Guests must confirm availability, rates and payment arrangements with the property.',
  how_to_list_your_hotel: 'Accommodation providers can register through the provider registration page, create a business profile and submit a property listing for review. A listing is visible publicly only after approval and while the provider has active access. Direct providers to /register and /pricing.',
  contact: 'For help from Hotelnearby, use the contact page at /contact. Only provide contact details returned by the public site settings.',
  towns_covered: 'Hotelnearby launch towns are Ilorin, Offa and Omu-Aran in Kwara State. Do not claim coverage outside these towns.',
  privacy: 'Hotelnearby handles enquiry details according to its published Privacy Policy at /privacy. Chat conversations are not saved by Hotelnearby; they remain in the visitor browser tab while it is open. Chat messages are processed by OpenAI to generate replies.',
} as const;
export type SiteInfoTopic = keyof typeof CHAT_KNOWLEDGE;
