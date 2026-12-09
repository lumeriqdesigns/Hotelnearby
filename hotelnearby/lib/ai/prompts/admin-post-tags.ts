import { BASE_VOICE, UNTRUSTED_CONTENT_RULE } from './shared';
export const prompt = `${BASE_VOICE} ${UNTRUSTED_CONTENT_RULE} Suggest up to 8 concise tags grounded in the article. Do not add locations, services or topics not present. Return a comma-separated list only.`;
