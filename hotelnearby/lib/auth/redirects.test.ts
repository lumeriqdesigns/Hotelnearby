import { describe, expect, it } from 'vitest';
import { HIDDEN_LOGIN_PATH, safeNextPath } from './redirects';

describe('authentication redirects', () => {
  it.each(['/admin-login', '/admin/login', '/login/admin', '/signin', '/sign-in', '/administrator', '/wp-admin'])(
    'recognises hidden login route %s', (path) => expect(HIDDEN_LOGIN_PATH.test(path)).toBe(true),
  );

  it('uses the role dashboard when no next path is supplied', () => {
    expect(safeNextPath(null, 'provider')).toBe('/provider');
    expect(safeNextPath(null, 'admin')).toBe('/admin');
  });

  it.each(['//evil.com', 'https://evil.com', '/\\\\evil.com', '/%2F%2Fevil.com', '/%5C%5Cevil.com'])(
    'rejects external or backslash next path %s', (path) => expect(safeNextPath(path, 'provider')).toBe('/provider'),
  );

  it('rejects double-encoded protocol-relative redirects', () => {
    expect(safeNextPath('/%252F%252Fevil.com', 'provider')).toBe('/provider');
    expect(safeNextPath('/%255C%255Cevil.com', 'provider')).toBe('/provider');
  });

  it('does not allow a redirect back into an alternate admin-login path', () => {
    expect(safeNextPath('/admin-login', 'provider')).toBe('/provider');
    expect(safeNextPath('/wp-admin', 'admin')).toBe('/admin');
  });

  it('keeps providers and admins in their own dashboard area', () => {
    expect(safeNextPath('/admin/settings', 'provider')).toBe('/provider');
    expect(safeNextPath('/provider/settings', 'admin')).toBe('/admin');
    expect(safeNextPath('/accommodations', 'provider')).toBe('/accommodations');
  });
});
