import { z } from 'zod';
import { normalizeNgPhone } from '@/lib/phone';

const phone = z.string().trim().min(7, 'Enter a Nigerian mobile number.').max(30)
  .refine((value) => normalizeNgPhone(value) !== null, 'Enter a valid Nigerian mobile number.');

export const providerProfileSchema = z.object({
  businessName: z.string().trim().min(2, 'Enter your business name.').max(120),
  description: z.string().trim().max(2000, 'Keep the description under 2,000 characters.'),
  contactPhone: phone,
  whatsappNumber: z.string().trim().max(30).optional().or(z.literal(''))
    .refine((value) => !value || normalizeNgPhone(value) !== null, 'Enter a valid Nigerian mobile number.'),
  address: z.string().trim().min(5, 'Enter the business address.').max(300),
  locationId: z.string().uuid('Choose a town.'),
  logoPath: z.string().max(500).optional().or(z.literal('')),
}).superRefine((value, ctx) => {
  if (value.logoPath && !/^[0-9a-f-]{36}\/[a-zA-Z0-9._-]+\.webp$/i.test(value.logoPath)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['logoPath'], message: 'Choose a valid WebP logo.' });
  }
});
