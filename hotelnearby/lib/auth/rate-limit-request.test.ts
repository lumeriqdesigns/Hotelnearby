import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const headersMock = vi.fn();
const rateLimitMock = vi.fn();
vi.mock('next/headers', () => ({ headers: () => headersMock() }));
vi.mock('@/lib/privacy', () => ({ getClientIp: () => '203.0.113.8', ipHash: () => 'hashed-client-ip' }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: (...args: unknown[]) => rateLimitMock(...args) }));

import { authRateLimit } from './rate-limit-request';

describe('authentication rate limits', () => {
  beforeEach(() => { vi.clearAllMocks(); headersMock.mockResolvedValue(new Headers()); rateLimitMock.mockResolvedValue(true); });
  it('applies the login IP limit before attempting password authentication', async () => {
    await expect(authRateLimit('login')).resolves.toBe(true);
    expect(rateLimitMock).toHaveBeenCalledWith('login', 'hashed-client-ip', 3600, 12);
  });
  it('fails closed when the rate-limit store fails', async () => {
    rateLimitMock.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(authRateLimit('login')).resolves.toBe(false);
  });
});
