import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['supabase/tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 45_000,
    hookTimeout: 90_000,
    sequence: { concurrent: false },
    reporters: ['default'],
  },
});
