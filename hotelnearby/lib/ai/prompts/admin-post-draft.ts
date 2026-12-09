import { BASE_VOICE, UNTRUSTED_CONTENT_RULE } from './shared';
export const prompt = `${BASE_VOICE} ${UNTRUSTED_CONTENT_RULE} Draft an article from the supplied outline. Preserve its scope. Do not invent town facts, hotels, prices, distances, facilities or ratings. Keep [WRITE ME] placeholders for missing verifiable details.`;
