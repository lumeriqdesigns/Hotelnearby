import { describe, expect, it } from 'vitest';
import { RATE_LIMIT_POLICY } from './rate-limit-policy';

describe('public and authenticated rate-limit policy', () => {
  it('limits signup, login, password reset and confirmation resend', () => {
    expect(RATE_LIMIT_POLICY.signup).toEqual({ windowSeconds: 3600, max: 5 });
    expect(RATE_LIMIT_POLICY.login).toEqual({ windowSeconds: 3600, max: 12 });
    expect(RATE_LIMIT_POLICY.passwordReset).toEqual({ windowSeconds: 3600, max: 5 });
    expect(RATE_LIMIT_POLICY.emailResend).toEqual({ windowSeconds: 3600, max: 5 });
  });
  it('limits enquiry and contact writes', () => {
    expect(RATE_LIMIT_POLICY.enquiry).toEqual({ windowSeconds: 3600, max: 5 });
    expect(RATE_LIMIT_POLICY.contact).toEqual({ windowSeconds: 3600, max: 5 });
  });
  it('limits chat, new chat starts, AI and listing events', () => {
    expect(RATE_LIMIT_POLICY.chat).toEqual({ windowSeconds: 600, max: 30 });
    expect(RATE_LIMIT_POLICY.chatFirst).toEqual({ windowSeconds: 600, max: 5 });
    expect(RATE_LIMIT_POLICY.ai).toEqual({ windowSeconds: 60, max: 12 });
    expect(RATE_LIMIT_POLICY.events).toEqual({ windowSeconds: 600, max: 120 });
    expect(RATE_LIMIT_POLICY.catalogueRead).toEqual({ windowSeconds: 60, max: 60 });
    expect(RATE_LIMIT_POLICY.privateApiRead).toEqual({ windowSeconds: 60, max: 120 });
    expect(RATE_LIMIT_POLICY.authCallback).toEqual({ windowSeconds: 60, max: 60 });
    expect(RATE_LIMIT_POLICY.paystackWebhook).toEqual({ windowSeconds: 600, max: 1000 });
    expect(RATE_LIMIT_POLICY.paystackWebhookIp).toEqual({ windowSeconds: 600, max: 120 });
    expect(RATE_LIMIT_POLICY.cronIp).toEqual({ windowSeconds: 600, max: 60 });
    expect(RATE_LIMIT_POLICY.cronDaily).toEqual({ windowSeconds: 600, max: 20 });
    expect(RATE_LIMIT_POLICY.cronEmails).toEqual({ windowSeconds: 600, max: 20 });
    expect(RATE_LIMIT_POLICY.providerOnboarding).toEqual({ windowSeconds: 3600, max: 20 });
    expect(RATE_LIMIT_POLICY.listingWrite).toEqual({ windowSeconds: 600, max: 60 });
    expect(RATE_LIMIT_POLICY.paystackCheckout).toEqual({ windowSeconds: 60, max: 5 });
  });
});
