import { BASE_VOICE, UNTRUSTED_CONTENT_RULE } from './shared';
export const prompt = `${BASE_VOICE} ${UNTRUSTED_CONTENT_RULE} Suggest one accurate listing title and amenities selected only from the supplied fixed amenity list. Never invent an amenity. Return valid JSON with keys title and amenities (array of exact supplied values).`;
