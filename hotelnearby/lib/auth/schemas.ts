import { z } from 'zod';
import { normalizeNgPhone } from '@/lib/phone';

const passwordSchema = z.string().min(8).max(128)
  .regex(/[A-Z]/, 'Add at least one uppercase letter.')
  .regex(/\d/, 'Add at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Add at least one symbol.');

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(100),
  businessName: z.string().trim().min(2, 'Enter your business name.').max(120),
  phone: z.string().trim().min(7, 'Enter your Nigerian phone number.').max(30).refine((value) => normalizeNgPhone(value) !== null, 'Enter a valid Nigerian mobile number.'),
  email: z.string().trim().email('Enter a valid email address.').max(254),
  password: passwordSchema,
  confirmPassword: z.string().min(1, 'Confirm your password.'),
  termsAccepted: z.literal('on', { errorMap: () => ({ message: 'You must agree to the Terms and Privacy Policy.' }) }),
}).refine((value) => value.password === value.confirmPassword, {
  path: ['confirmPassword'], message: 'The passwords do not match.',
});

export const emailSchema = z.string().trim().email().max(254);
export const resetPasswordSchema = z.object({
  password: passwordSchema,
  confirmPassword: z.string().min(1, 'Confirm your password.'),
}).refine((value) => value.password === value.confirmPassword, {
  path: ['confirmPassword'], message: 'The passwords do not match.',
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});
