import type { AIFeature } from '../types';
import { prompt as providerListingDescription } from './provider-listing-description';
import { prompt as providerImproveText } from './provider-improve-text';
import { prompt as providerTitleAmenities } from './provider-title-amenities';
import { prompt as providerListingCheck } from './provider-listing-check';
import { prompt as providerHouseRules } from './provider-house-rules';
import { prompt as providerRoomType } from './provider-room-type';
import { prompt as providerEnquiryReply } from './provider-enquiry-reply';
import { prompt as adminPostOutline } from './admin-post-outline';
import { prompt as adminPostDraft } from './admin-post-draft';
import { prompt as adminPostPolish } from './admin-post-polish';
import { prompt as adminPostExcerpt } from './admin-post-excerpt';
import { prompt as adminPostSeo } from './admin-post-seo';
import { prompt as adminPostTags } from './admin-post-tags';
import { prompt as adminPostClaims } from './admin-post-claims';
import { prompt as adminListingReview } from './admin-listing-review';
export const AI_PROMPTS: Record<AIFeature, string> = {
 provider_listing_description: providerListingDescription, provider_improve_text: providerImproveText,
 provider_title_amenities: providerTitleAmenities, provider_listing_check: providerListingCheck,
 provider_house_rules: providerHouseRules, provider_room_type: providerRoomType, provider_enquiry_reply: providerEnquiryReply,
 admin_post_outline: adminPostOutline, admin_post_draft: adminPostDraft, admin_post_polish: adminPostPolish,
 admin_post_excerpt: adminPostExcerpt, admin_post_seo: adminPostSeo, admin_post_tags: adminPostTags,
 admin_post_claims: adminPostClaims, admin_listing_review: adminListingReview,
};
