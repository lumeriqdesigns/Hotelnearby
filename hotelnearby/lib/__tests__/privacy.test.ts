import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/env.server', () => ({ serverEnv: { IP_HASH_SALT: 'test-salt-that-is-long-enough-for-testing' } }));

import { getClientIp, ipHash, visitorKey } from '@/lib/privacy';

describe('privacy helpers', () => {
  it('hashes the same IP and salt deterministically', () => {
    expect(ipHash('203.0.113.10', 'salt')).toBe(ipHash('203.0.113.10', 'salt'));
    expect(ipHash('203.0.113.10', 'salt')).not.toBe('203.0.113.10');
  });
  it('changes the IP hash when the salt changes', () => {
    expect(ipHash('203.0.113.10', 'salt-a')).not.toBe(ipHash('203.0.113.10', 'salt-b'));
  });
  it('rotates visitor keys by UTC date', () => {
    const ua = 'Example Browser';
    expect(visitorKey('203.0.113.10', ua, new Date('2026-12-01T23:59:00Z'), 'salt'))
      .not.toBe(visitorKey('203.0.113.10', ua, new Date('2026-12-02T00:01:00Z'), 'salt'));
  });
  it('is stable for the same visitor inputs on the same UTC date', () => {
    const date = new Date('2026-12-02T10:00:00Z');
    expect(visitorKey('203.0.113.10', 'ua', date, 'salt')).toBe(
      visitorKey('203.0.113.10', 'ua', date, 'salt'),
    );
  });
});

describe('getClientIp', () => {
  it('uses the right-most forwarded address, not a client-prepended spoofed address', () => {
    const headers = new Headers({ 'x-forwarded-for': '198.51.100.99, 203.0.113.10' });
    expect(getClientIp(headers)).toBe('203.0.113.10');
  });
  it('supports IPv6', () => {
    expect(getClientIp(new Headers({ 'x-forwarded-for': '2001:db8::99, 2001:db8::1' }))).toBe('2001:db8::1');
  });
  it('prefers the trusted x-real-ip edge header', () => {
    expect(getClientIp(new Headers({ 'x-forwarded-for': '198.51.100.99, 203.0.113.10', 'x-real-ip': '192.0.2.4' }))).toBe('192.0.2.4');
  });
  it('ignores invalid forwarded values and checks x-real-ip', () => {
    expect(getClientIp(new Headers({ 'x-forwarded-for': 'not-an-ip', 'x-real-ip': '198.51.100.2' })))
      .toBe('198.51.100.2');
  });
  it('returns null when no valid address exists', () => {
    expect(getClientIp(new Headers({ 'x-forwarded-for': 'not-an-ip' }))).toBeNull();
  });
  it('uses a loopback identifier only for local development or explicitly enabled E2E', () => {
    expect(getClientIp(new Headers({ host: 'localhost:3000' }))).toBeNull();
    vi.stubEnv('E2E_TEST_MODE', 'true');
    expect(getClientIp(new Headers({ host: '127.0.0.1:3000' }))).toBe('127.0.0.1');
    vi.unstubAllEnvs();
  });
});
