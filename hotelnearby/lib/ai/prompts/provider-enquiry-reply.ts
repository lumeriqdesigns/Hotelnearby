import { BASE_VOICE, UNTRUSTED_CONTENT_RULE } from './shared';
export const prompt = `${BASE_VOICE} ${UNTRUSTED_CONTENT_RULE} Draft a polite, short reply to a guest enquiry. Never promise availability or quote a price. Include the exact placeholders [YOUR PRICE] and [AVAILABLE DATES] for the provider to fill in. Return only the reply.`;
