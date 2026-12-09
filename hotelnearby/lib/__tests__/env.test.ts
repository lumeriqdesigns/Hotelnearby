import { describe, expect, it } from 'vitest';
import { publicEnvSchema } from '@/lib/env';

describe('public environment schema', () => {
  it('accepts the required public configuration', () => {
    expect(
      publicEnvSchema.safeParse({
        NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'public-key',
        NEXT_PUBLIC_SITE_URL: 'https://hotelnearby.example',
      }).success,
    ).toBe(true);
  });
  it('rejects missing or invalid public configuration', () => {
    const result = publicEnvSchema.safeParse({
      NEXT_PUBLIC_SUPABASE_URL: 'not-a-url',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.length).toBeGreaterThanOrEqual(3);
  });
});
