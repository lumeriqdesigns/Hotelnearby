import { z } from 'zod';
import type { AIFeature } from './types';
const limits: Record<AIFeature, number> = {
 provider_listing_description: 5000, provider_improve_text: 5000, provider_title_amenities: 4000,
 provider_listing_check: 5000, provider_house_rules: 2500, provider_room_type: 1200, provider_enquiry_reply: 2500,
 admin_post_outline: 3000, admin_post_draft: 12000, admin_post_polish: 12000, admin_post_excerpt: 12000,
 admin_post_seo: 12000, admin_post_tags: 12000, admin_post_claims: 12000, admin_listing_review: 8000,
};
export const AI_FEATURES = Object.keys(limits) as AIFeature[];
export function schemaForFeature(feature: AIFeature) {
 return z.object({ content: z.string().trim().min(1, 'Add some content first.').max(limits[feature], `Content is too long. Maximum ${limits[feature].toLocaleString()} characters.`) }).strict();
}
export function isAIFeature(value: string): value is AIFeature { return AI_FEATURES.includes(value as AIFeature); }
