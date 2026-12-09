import { describe, expect, it } from 'vitest';
import { isAIFeature, schemaForFeature } from './schemas';
describe('AI feature schemas', () => {
 it('recognises only declared features', () => { expect(isAIFeature('provider_listing_description')).toBe(true); expect(isAIFeature('admin_unknown')).toBe(false); });
 it('rejects empty content and oversized feature input', () => {
  expect(schemaForFeature('provider_room_type').safeParse({ content: ' ' }).success).toBe(false);
  expect(schemaForFeature('provider_room_type').safeParse({ content: 'x'.repeat(1201) }).success).toBe(false);
 });
 it('rejects unexpected payload properties', () => { expect(schemaForFeature('provider_improve_text').safeParse({ content: 'Hello', userId: 'forged' }).success).toBe(false); });
 it('accepts bounded content', () => { expect(schemaForFeature('admin_post_outline').safeParse({ content: 'Where to stay in Ilorin' }).success).toBe(true); });
});
