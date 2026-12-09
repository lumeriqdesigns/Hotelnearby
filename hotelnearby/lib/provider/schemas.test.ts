import { describe, expect, it } from 'vitest';
import { providerProfileSchema } from '@/lib/provider/schemas';

describe('providerProfileSchema', () => {
  const valid = {
    businessName: 'Palmview Hotel',
    description: 'A comfortable place to stay.',
    contactPhone: '0803 123 4567',
    whatsappNumber: '0803 123 4567',
    address: '12 Unity Road, GRA',
    locationId: '2b8e8b22-51e0-4b3e-a62c-22b6d9d4e4c1',
    logoPath: '',
  };

  it('accepts valid provider onboarding data', () => {
    expect(providerProfileSchema.safeParse(valid).success).toBe(true);
  });
  it('rejects invalid Nigerian phone numbers', () => {
    expect(providerProfileSchema.safeParse({ ...valid, contactPhone: '12345' }).success).toBe(false);
  });
  it('requires an active town selection in UUID form', () => {
    expect(providerProfileSchema.safeParse({ ...valid, locationId: '' }).success).toBe(false);
  });
  it('rejects a logo path outside the expected UUID/webp shape', () => {
    expect(providerProfileSchema.safeParse({ ...valid, logoPath: 'someone/logo.png' }).success).toBe(false);
  });
  it('allows WhatsApp to be omitted', () => {
    expect(providerProfileSchema.safeParse({ ...valid, whatsappNumber: '' }).success).toBe(true);
  });
});
