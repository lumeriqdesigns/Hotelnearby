export type AIFeature =
  | 'provider_listing_description' | 'provider_improve_text' | 'provider_title_amenities'
  | 'provider_listing_check' | 'provider_house_rules' | 'provider_room_type' | 'provider_enquiry_reply'
  | 'admin_post_outline' | 'admin_post_draft' | 'admin_post_polish' | 'admin_post_excerpt'
  | 'admin_post_seo' | 'admin_post_tags' | 'admin_post_claims' | 'admin_listing_review';

export type AIRunErrorCode = 'unauthenticated' | 'forbidden' | 'rate_limited' | 'quota_exhausted' | 'budget_exhausted' | 'invalid_input' | 'timeout' | 'unavailable' | 'database';
export type AIRunResult = { ok: true; text: string; remaining: number } | { ok: false; error: string; code: AIRunErrorCode; remaining?: number };
