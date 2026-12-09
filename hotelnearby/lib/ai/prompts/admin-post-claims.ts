import { BASE_VOICE, UNTRUSTED_CONTENT_RULE } from './shared';
export const prompt = `${BASE_VOICE} ${UNTRUSTED_CONTENT_RULE} Extract factual claims in the supplied text that a human editor should double-check. Do not verify them, browse, correct them, or infer truth. Return a short bullet list; if none, say no clear factual claims were found.`;
