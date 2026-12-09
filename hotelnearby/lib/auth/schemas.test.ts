import { describe, expect, it } from 'vitest';
import { registerSchema, resetPasswordSchema } from './schemas';

const validRegistration = {
  fullName: 'Ada Example',
  businessName: 'Ada Suites',
  phone: '0803 123 4567',
  email: 'ada@example.com',
  password: 'StrongPass!2',
  confirmPassword: 'StrongPass!2',
  termsAccepted: 'on',
};

describe('auth validation schemas', () => {
  it('accepts a valid provider registration with a Nigerian mobile number', () => {
    expect(registerSchema.safeParse(validRegistration).success).toBe(true);
  });

  it('rejects invalid Nigerian phone numbers and missing legal consent', () => {
    expect(registerSchema.safeParse({ ...validRegistration, phone: '12345' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...validRegistration, termsAccepted: undefined }).success).toBe(false);
  });

  it('rejects password mismatch on registration and reset', () => {
    expect(registerSchema.safeParse({ ...validRegistration, confirmPassword: 'Different!2' }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: 'StrongPass!2', confirmPassword: 'Different!2' }).success).toBe(false);
  });
});
