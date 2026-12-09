import { describe, expect, it } from 'vitest';
import { readBoundedBytes, readBoundedJson } from './request-body';

describe('bounded JSON request reader', () => {
  it('parses valid JSON within the byte limit', async () => {
    const request = new Request('https://hotelnearby.example/api/chat', { method: 'POST', body: JSON.stringify({ message: 'hello' }) });
    await expect(readBoundedJson(request, 100)).resolves.toEqual({ ok: true, value: { message: 'hello' } });
  });
  it('rejects oversized declared and streamed bodies', async () => {
    const declared = new Request('https://hotelnearby.example/api/chat', { method: 'POST', headers: { 'content-length': '200' }, body: 'x'.repeat(200) });
    await expect(readBoundedJson(declared, 100)).resolves.toEqual({ ok: false, reason: 'too_large' });
    const streamed = new Request('https://hotelnearby.example/api/chat', { method: 'POST', body: 'x'.repeat(200) });
    await expect(readBoundedJson(streamed, 100)).resolves.toEqual({ ok: false, reason: 'too_large' });
  });
  it('returns bounded raw bytes for signed webhook verification', async () => {
    const request = new Request('https://hotelnearby.example/api/webhooks/paystack', { method: 'POST', body: 'signed-body' });
    await expect(readBoundedBytes(request, 100)).resolves.toEqual(new TextEncoder().encode('signed-body'));
  });
  it('rejects malformed JSON', async () => {
    const request = new Request('https://hotelnearby.example/api/chat', { method: 'POST', body: '{' });
    await expect(readBoundedJson(request, 100)).resolves.toEqual({ ok: false, reason: 'invalid_json' });
  });
});
