import { describe, expect, it } from 'vitest';
import { FIXED_AMENITIES, listingImageAddSchema, listingImageReorderSchema, listingSaveSchema } from '@/lib/listings/schemas';

const valid = {
  title: 'A comfortable stay', type: 'hotel', locationId: '123e4567-e89b-12d3-a456-426614174000',
  address: 'Central Ilorin', latitude: null, longitude: null, description: 'A calm and comfortable place to stay.',
  amenities: ['Wi-Fi', 'Generator or power backup'], priceFrom: 25000, priceTo: 45000,
};

describe('listingSaveSchema', () => {
  it('accepts valid listing details and naira prices', () => {
    expect(listingSaveSchema.safeParse(valid).success).toBe(true);
  });
  it('enforces title length', () => {
    expect(listingSaveSchema.safeParse({ ...valid, title: 'No' }).success).toBe(false);
    expect(listingSaveSchema.safeParse({ ...valid, title: 'x'.repeat(121) }).success).toBe(false);
  });
  it('requires both coordinates or neither', () => {
    expect(listingSaveSchema.safeParse({ ...valid, latitude: 8.5, longitude: null }).success).toBe(false);
    expect(listingSaveSchema.safeParse({ ...valid, latitude: 8.5, longitude: 4.5 }).success).toBe(true);
  });
  it('rejects a price-to value lower than price-from', () => {
    expect(listingSaveSchema.safeParse({ ...valid, priceFrom: 50000, priceTo: 30000 }).success).toBe(false);
  });
  it('requires a starting price when a maximum price is entered', () => {
    expect(listingSaveSchema.safeParse({ ...valid, priceFrom: '', priceTo: 30000 }).success).toBe(false);
  });
  it('rejects duplicate amenities', () => {
    expect(listingSaveSchema.safeParse({ ...valid, amenities: ['Wi-Fi', 'Wi-Fi'] }).success).toBe(false);
  });
  it('allows no more than five custom amenities', () => {
    const custom = ['Pool bar', 'Rooftop', 'Gym', 'Spa', 'Garden', 'Cinema'];
    expect(listingSaveSchema.safeParse({ ...valid, amenities: [...FIXED_AMENITIES, ...custom] }).success).toBe(false);
    expect(listingSaveSchema.safeParse({ ...valid, amenities: [...FIXED_AMENITIES, ...custom.slice(0, 5)] }).success).toBe(true);
  });
  it('caps the description at 5,000 characters', () => {
    expect(listingSaveSchema.safeParse({ ...valid, description: 'x'.repeat(5001) }).success).toBe(false);
  });
});


describe('listing photo schemas', () => {
  const listingId = '123e4567-e89b-12d3-a456-426614174000';
  const userId = '123e4567-e89b-12d3-a456-426614174001';
  const photoId = '123e4567-e89b-12d3-a456-426614174002';

  it('accepts the required provider/listing/UUID WebP storage path', () => {
    expect(listingImageAddSchema.safeParse({
      listingId,
      storagePath: `${userId}/${listingId}/${photoId}.webp`,
      alt: 'Hotel exterior',
      position: 0,
    }).success).toBe(true);
  });

  it('rejects a photo path outside the provider/listing folder convention', () => {
    expect(listingImageAddSchema.safeParse({
      listingId,
      storagePath: `${userId}/${photoId}.webp`,
      alt: '',
      position: 0,
    }).success).toBe(false);
  });

  it('rejects duplicate photo ids in a reorder request', () => {
    expect(listingImageReorderSchema.safeParse({ listingId, imageIds: [photoId, photoId] }).success).toBe(false);
  });
});
