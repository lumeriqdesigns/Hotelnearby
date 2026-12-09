import { BASE_VOICE, UNTRUSTED_CONTENT_RULE } from './shared';
export const prompt = `${BASE_VOICE} ${UNTRUSTED_CONTENT_RULE} Create a useful article outline from the supplied topic and town. Do not state unverified local facts. Use [WRITE ME] where verifiable town-specific detail is needed. Return headings and concise bullet points only.`;
