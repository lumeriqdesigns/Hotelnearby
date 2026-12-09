import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  user: null as { id: string } | null,
  profile: null as { id: string; role: string; status: string } | null,
  profileError: null as Error | null,
  getUser: vi.fn(),
  maybeSingle: vi.fn(),
  createClient: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({ redirect: (path: string) => mocks.redirect(path) }));
vi.mock('@/lib/supabase/server', () => ({ createClient: () => mocks.createClient() }));

import { requireAdmin } from './auth';

describe('requireAdmin server authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.user = { id: 'admin-user-id' };
    mocks.profile = { id: 'admin-user-id', role: 'admin', status: 'active' };
    mocks.profileError = null;
    mocks.getUser.mockImplementation(async () => ({ data: { user: mocks.user } }));
    mocks.maybeSingle.mockImplementation(async () => ({ data: mocks.profile, error: mocks.profileError }));
    mocks.createClient.mockResolvedValue({
      auth: { getUser: mocks.getUser },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }) }),
    });
    mocks.redirect.mockImplementation((path: string) => { throw new Error(`redirect:${path}`); });
  });

  it('redirects anonymous requests to login', async () => {
    mocks.user = null;
    await expect(requireAdmin()).rejects.toThrow('redirect:/login');
    expect(mocks.redirect).toHaveBeenCalledWith('/login');
  });

  it('rejects provider accounts even when their profile is active', async () => {
    mocks.profile = { id: 'admin-user-id', role: 'provider', status: 'active' };
    await expect(requireAdmin()).rejects.toThrow('redirect:/login');
  });

  it('rejects suspended administrators', async () => {
    mocks.profile = { id: 'admin-user-id', role: 'admin', status: 'suspended' };
    await expect(requireAdmin()).rejects.toThrow('redirect:/login');
  });

  it('rejects profile lookup failures', async () => {
    mocks.profileError = new Error('database error');
    await expect(requireAdmin()).rejects.toThrow('redirect:/login');
  });

  it('returns the authenticated user and session-scoped client for an active admin', async () => {
    const result = await requireAdmin();
    expect(result.user).toEqual({ id: 'admin-user-id' });
    expect(result.supabase).toBeTruthy();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
