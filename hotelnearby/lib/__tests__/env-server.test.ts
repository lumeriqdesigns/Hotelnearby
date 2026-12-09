import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
import { serverEnvSchema } from '@/lib/env.server';

describe('server environment schema', () => {
  it('requires the service-role key and a sufficiently long IP hash salt', () => {
    expect(
      serverEnvSchema.safeParse({
        SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
        IP_HASH_SALT: 'this-is-a-test-salt-that-is-at-least-32-characters',
      }).success,
    ).toBe(true);
  });

  it('rejects missing or short server secrets', () => {
    const result = serverEnvSchema.safeParse({
      SUPABASE_SERVICE_ROLE_KEY: '',
      IP_HASH_SALT: 'short',
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.length).toBeGreaterThanOrEqual(2);
  });
});
