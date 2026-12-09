import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/env', () => ({ publicEnv: { NEXT_PUBLIC_SUPABASE_URL: 'https://hotelnearby-test.supabase.co' } }));

import { sanitisePostHtml } from './sanitize';

describe('post HTML sanitization', () => {
  it('removes script tags and event-handler attributes', () => {
    const html = sanitisePostHtml('<p onclick="alert(1)">Safe</p><script>alert(1)</script>');
    expect(html).toContain('<p>Safe</p>');
    expect(html).not.toContain('onclick');
    expect(html).not.toContain('<script');
  });
  it('rejects javascript and protocol-relative links', () => {
    const html = sanitisePostHtml('<a href="javascript:alert(1)">bad</a><a href="//evil.example">external</a><a href="/\\\\evil.example">backslash</a>');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('href="//evil.example"');
    expect(html).not.toContain('href="/\\\\evil.example"');
  });
  it('adds safe rel attributes to new-tab links and restricts inline images to the public post bucket', () => {
    const html = sanitisePostHtml('<a href="https://example.com" target="_blank">read</a><img src="https://hotelnearby-test.supabase.co/storage/v1/object/public/post-covers/cover.webp"><img src="https://evil.example/x.webp">');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
    expect(html).toContain('post-covers/cover.webp');
    expect(html).not.toContain('evil.example');
  });
});
