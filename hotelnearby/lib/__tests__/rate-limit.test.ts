import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ rpc }) }));

import { formatRateLimitKey, rateLimit } from '@/lib/rate-limit';

describe('rate limit key', () => {
  it('formats hashed-IP keys', () => expect(formatRateLimitKey('enquiry', 'abc123hash')).toBe('enquiry:abc123hash'));
  it('formats signed-in user keys', () => expect(formatRateLimitKey('ai', 'user:user-123')).toBe('ai:user:user-123'));
  it('rejects raw IP addresses', () => expect(() => formatRateLimitKey('enquiry', '203.0.113.4')).toThrow());
  it('rejects invalid scopes', () => expect(() => formatRateLimitKey('bad scope', 'hash')).toThrow());
});

describe('rateLimit', () => {
  beforeEach(() => rpc.mockReset());
  it('calls the service-role database function with exact arguments', async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    await expect(rateLimit('chat', 'visitor-hash', 600, 30)).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith('rate_limit_hit', {
      p_key: 'chat:visitor-hash',
      p_window_seconds: 600,
      p_max: 30,
    });
  });
  it('returns false when the database limit is reached', async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    await expect(rateLimit('chat', 'visitor-hash', 600, 30)).resolves.toBe(false);
  });
  it('fails closed when the database function errors', async () => {
    rpc.mockResolvedValue({ data: null, error: new Error('database unavailable') });
    await expect(rateLimit('chat', 'visitor-hash', 600, 30)).resolves.toBe(false);
  });
});
