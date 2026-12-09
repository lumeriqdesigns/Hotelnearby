import { BASE_VOICE, UNTRUSTED_CONTENT_RULE } from './shared';
export const prompt = `${BASE_VOICE} ${UNTRUSTED_CONTENT_RULE} Write a concise, accurate article excerpt of no more than 320 characters. Use only facts present in the article. Return only the excerpt.`;
