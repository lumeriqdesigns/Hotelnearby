import { describe, expect, it } from 'vitest';
import { hasSafeRequestOrigin } from './origin';

describe('browser request origin guard', () => {
  it('accepts an exact same-origin request', () => {
    expect(hasSafeRequestOrigin(new Request('https://hotelnearby.example/api/chat', { headers: { origin: 'https://hotelnearby.example' } }))).toBe(true);
  });
  it('rejects cross-origin and malformed origins', () => {
    expect(hasSafeRequestOrigin(new Request('https://hotelnearby.example/api/chat', { headers: { origin: 'https://evil.example' } }))).toBe(false);
    expect(hasSafeRequestOrigin(new Request('https://hotelnearby.example/api/chat', { headers: { origin: 'null' } }))).toBe(false);
  });
  it('rejects an origin-less request marked as cross-site', () => {
    expect(hasSafeRequestOrigin(new Request('https://hotelnearby.example/api/events', { headers: { 'sec-fetch-site': 'cross-site' } }))).toBe(false);
  });
  it('requires an Origin for cookie-authenticated API writes', () => {
    expect(hasSafeRequestOrigin(new Request('https://hotelnearby.example/api/ai/write'), true)).toBe(false);
  });
  it('allows origin-less non-browser requests for public endpoints', () => {
    expect(hasSafeRequestOrigin(new Request('https://hotelnearby.example/api/chat'))).toBe(true);
  });
});
