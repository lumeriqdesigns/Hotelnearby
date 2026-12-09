import { describe, expect, it } from 'vitest';
import { addOneMonthClamped } from './period';

describe('addOneMonthClamped', () => {
  it('clamps January 31 to the last day of February', () => {
    expect(addOneMonthClamped('2026-01-31T12:00:00.000Z').toISOString()).toBe('2026-02-28T12:00:00.000Z');
  });
  it('preserves day where possible', () => {
    expect(addOneMonthClamped('2026-03-15T12:00:00.000Z').toISOString()).toBe('2026-04-15T12:00:00.000Z');
  });
});
