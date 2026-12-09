import { describe, expect, it } from 'vitest';
import { renderTemplate } from './index';
import { absoluteUrl } from '../render';

const templates = [
  'new_enquiry', 'welcome', 'trial_ending', 'payment_failed', 'early_bird_ending',
  'listing_approved', 'listing_rejected', 'subscription_activated', 'subscription_cancelled',
] as const;

describe('Hotelnearby email templates', () => {
  it.each(templates)('%s returns HTML and plain text', (template) => {
    const rendered = renderTemplate(template, {
      name: 'Ada', visitor_name: 'Guest', visitor_phone: '+2348031234567',
      visitor_email: 'guest@example.com', listing_title: 'Garden Suites',
      message: 'Please share availability.', reason: 'Please add a current photo.',
      grace_days_left: 3, trial_ends_at: '2026-12-12', early_bird_ends_at: '2027-01-08',
    });
    expect(rendered.subject.length).toBeGreaterThan(4);
    expect(rendered.html).toContain('Hotelnearby');
    expect(rendered.text.length).toBeGreaterThan(10);
  });

  it('uses absolute site URLs for internal calls to action', () => {
    expect(absoluteUrl('/provider/enquiries')).toBe('https://hotelnearby.example/provider/enquiries');
  });

  it('escapes enquiry details and includes WhatsApp, call and dashboard actions', () => {
    const rendered = renderTemplate('new_enquiry', {
      visitor_name: '<Guest>', visitor_phone: '+234 803 123 4567',
      listing_title: 'Garden & Suites', message: '<script>alert(1)</script>',
    });
    expect(rendered.html).toContain('&lt;Guest&gt;');
    expect(rendered.html).not.toContain('<script>');
    expect(rendered.html).toContain('https://wa.me/2348031234567');
    expect(rendered.html).toContain('tel:+2348031234567');
    expect(rendered.html).toContain('/provider/enquiries');
  });
});
