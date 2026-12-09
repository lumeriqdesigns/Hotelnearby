import { describe, expect, it } from 'vitest';
import { matchesCronSecret } from './cron-auth-core';

describe('cron secret comparison', () => {
  it('accepts the configured secret', () => {
    expect(matchesCronSecret('cron-secret', 'cron-secret')).toBe(true);
  });

  it('rejects missing, empty and incorrect secrets', () => {
    expect(matchesCronSecret(undefined, 'cron-secret')).toBe(false);
    expect(matchesCronSecret('cron-secret', undefined)).toBe(false);
    expect(matchesCronSecret('', 'cron-secret')).toBe(false);
    expect(matchesCronSecret('wrong', 'cron-secret')).toBe(false);
  });
});
