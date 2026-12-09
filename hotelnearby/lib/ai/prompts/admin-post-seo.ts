import { BASE_VOICE, UNTRUSTED_CONTENT_RULE } from './shared';
export const prompt = `${BASE_VOICE} ${UNTRUSTED_CONTENT_RULE} Suggest an SEO title of at most 70 characters and meta description of at most 170 characters based only on the article. Do not add claims. Return valid JSON with seoTitle and seoDescription.`;
