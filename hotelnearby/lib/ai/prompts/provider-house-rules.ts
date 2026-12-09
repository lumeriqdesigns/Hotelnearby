import { BASE_VOICE, UNTRUSTED_CONTENT_RULE } from './shared';
export const prompt = `${BASE_VOICE} ${UNTRUSTED_CONTENT_RULE} Draft concise, neutral house-rule wording based only on the rules the provider supplied. Do not invent check-in times, fees, restrictions, or policies. Mark missing details as [PLEASE CONFIRM]. Return only the wording.`;
