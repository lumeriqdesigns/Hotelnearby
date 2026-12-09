import { BASE_VOICE, UNTRUSTED_CONTENT_RULE } from './shared';
export const prompt = `${BASE_VOICE} ${UNTRUSTED_CONTENT_RULE} Improve the wording of the supplied room-type name or description without adding room features, bed sizes, occupancy, views, or facilities. Return only the wording.`;
