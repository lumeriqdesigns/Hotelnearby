import { describe, expect, it } from 'vitest';
import { formatNaira, koboToNaira, nairaToKobo } from '@/lib/money';

describe('money helpers', () => {
  it('converts kobo to naira', () => expect(koboToNaira(500_000)).toBe(5_000));
  it('converts naira to integer kobo', () => expect(nairaToKobo(5_000)).toBe(500_000));
  it('rounds decimal naira to the nearest kobo', () => {
    expect(nairaToKobo(12.345)).toBe(1_235);
    expect(nairaToKobo(12.344)).toBe(1_234);
    expect(nairaToKobo(1.005)).toBe(101);
  });
  it('formats 500000 kobo as ₦5,000', () => expect(formatNaira(500_000)).toBe('₦5,000'));
  it('rejects non-finite and fractional kobo amounts', () => {
    expect(() => formatNaira(Number.NaN)).toThrow(TypeError);
    expect(() => koboToNaira(12.5)).toThrow(TypeError);
  });
});
