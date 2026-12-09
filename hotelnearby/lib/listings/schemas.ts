import { z } from 'zod';

export const listingBasicsSchema = z.object({
  title: z.string().trim().min(3, 'Use at least 3 characters.').max(120, 'Keep the title under 120 characters.'),
  type: z.enum(['hotel', 'guesthouse', 'lodge', 'resort', 'apartment']),
  locationId: z.string().uuid('Choose an active town.'),
  address: z.string().trim().max(300, 'Keep the address under 300 characters.').optional().or(z.literal('')),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});

export const listingDetailsSchema = z.object({
  description: z.string().max(5000, 'Keep the description under 5,000 characters.'),
  amenities: z.array(z.string().trim().min(1).max(60)).max(25, 'Choose no more than 25 amenities.'),
}).superRefine((value, ctx) => {
  const custom = value.amenities.filter((item) => !(FIXED_AMENITIES as readonly string[]).includes(item));
  if (new Set(value.amenities).size !== value.amenities.length) ctx.addIssue({ code: 'custom', path: ['amenities'], message: 'Remove duplicate amenities.' });
  if (custom.length > 5) ctx.addIssue({ code: 'custom', path: ['amenities'], message: 'You can add up to 5 custom amenities.' });
});

export const listingPricingSchema = z.object({
  priceFrom: z.coerce.number().finite().min(0, 'Enter a valid starting price.'),
  priceTo: z.union([z.literal(''), z.coerce.number().finite().min(0)]).optional(),
}).superRefine((value, ctx) => {
  if (value.priceTo !== '' && value.priceTo !== undefined && value.priceTo < value.priceFrom) {
    ctx.addIssue({ code: 'custom', path: ['priceTo'], message: 'The maximum price must be at least the starting price.' });
  }
});

export const listingSaveSchema = listingBasicsSchema.extend({
  id: z.string().uuid().optional(),
  description: z.string().max(5000).default(''),
  houseRules: z.string().max(3000).default(''),
  roomTypes: z.string().max(3000).default(''),
  amenities: z.array(z.string().trim().min(1).max(60)).max(25).default([]),
  priceFrom: z.union([z.literal(''), z.coerce.number().finite().min(0)]).optional(),
  priceTo: z.union([z.literal(''), z.coerce.number().finite().min(0)]).optional(),
}).superRefine((value, ctx) => {
  const custom = value.amenities.filter((item) => !(FIXED_AMENITIES as readonly string[]).includes(item));
  if (new Set(value.amenities).size !== value.amenities.length) ctx.addIssue({ code: 'custom', path: ['amenities'], message: 'Remove duplicate amenities.' });
  if (custom.length > 5) ctx.addIssue({ code: 'custom', path: ['amenities'], message: 'You can add up to 5 custom amenities.' });
  if ((value.priceFrom === '' || value.priceFrom === undefined) && value.priceTo !== '' && value.priceTo !== undefined) {
    ctx.addIssue({ code: 'custom', path: ['priceFrom'], message: 'Enter a starting price before setting a maximum.' });
  }
  if (value.priceFrom !== '' && value.priceFrom !== undefined && value.priceTo !== '' && value.priceTo !== undefined && value.priceTo < value.priceFrom) {
    ctx.addIssue({ code: 'custom', path: ['priceTo'], message: 'The maximum price must be at least the starting price.' });
  }
  if ((value.latitude == null) !== (value.longitude == null)) {
    ctx.addIssue({ code: 'custom', path: ['latitude'], message: 'Enter both map coordinates, or leave both empty.' });
  }
});

export const FIXED_AMENITIES = [
  'Generator or power backup', 'Water supply', '24-hour security', 'Parking', 'Wi-Fi',
  'Air conditioning', 'Breakfast', 'Restaurant', 'Laundry', 'Swimming pool',
  'Conference hall', 'Airport pickup', 'Wheelchair access', 'TV',
] as const;

export type ListingSaveInput = z.infer<typeof listingSaveSchema>;

export const listingImageFileSchema = z.custom<File>(
  (value) => typeof File !== 'undefined' && value instanceof File && value.type === 'image/webp' && value.size > 0 && value.size <= 300 * 1024,
  { message: 'Choose a WebP photo smaller than 300 KB.' },
);

export const listingImageAddSchema = z.object({
  listingId: z.string().uuid(),
  storagePath: z.string().min(1).max(500).regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/i, 'Upload a valid WebP photo.'),
  alt: z.string().max(180),
  position: z.number().int().min(0).max(100),
});
export const listingImageUpdateSchema = z.object({
  listingId: z.string().uuid(), imageId: z.string().uuid(), alt: z.string().max(180), isCover: z.boolean().optional(),
});
export const listingImageReorderSchema = z.object({
  listingId: z.string().uuid(), imageIds: z.array(z.string().uuid()).max(100),
}).superRefine((value, ctx) => {
  if (new Set(value.imageIds).size !== value.imageIds.length) ctx.addIssue({ code: 'custom', path: ['imageIds'], message: 'The photo order contains duplicates.' });
});
export const listingImageDeleteSchema = z.object({ listingId: z.string().uuid(), imageId: z.string().uuid() });
export const listingPauseSchema = z.object({ listingId: z.string().uuid(), paused: z.boolean() });
export const listingIdSchema = z.string().uuid();
