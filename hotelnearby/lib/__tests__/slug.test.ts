import { describe, expect, it } from 'vitest';
import { slugify, uniqueSlug } from '@/lib/slug';

describe('slugify', () => {
  it('lowercases, strips accents and replaces punctuation with hyphens', () => {
    expect(slugify(' Hôtel À la Plage! ')).toBe('hotel-a-la-plage');
  });
  it('collapses repeated separators and trims hyphens', () => {
    expect(slugify('  Hello---World  ')).toBe('hello-world');
  });
  it('limits output to 80 characters without a trailing hyphen', () => {
    const result = slugify(`${'a'.repeat(78)} b c`);
    expect(result).toHaveLength(80);
    expect(result.endsWith('-')).toBe(false);
  });
  it('returns an empty slug for punctuation-only input', () => expect(slugify('***')).toBe(''));
});

describe('uniqueSlug', () => {
  it('returns the base when it is available', async () => {
    expect(await uniqueSlug('Ilorin Hotel', () => false)).toBe('ilorin-hotel');
  });
  it('appends -2, -3 and so on until available', async () => {
    const taken = new Set(['ilorin-hotel', 'ilorin-hotel-2', 'ilorin-hotel-3']);
    expect(await uniqueSlug('Ilorin Hotel', (candidate) => taken.has(candidate))).toBe('ilorin-hotel-4');
  });
  it('supports an asynchronous existence check', async () => {
    expect(await uniqueSlug('Offa Lodge', async (candidate) => candidate === 'offa-lodge')).toBe('offa-lodge-2');
  });
});
