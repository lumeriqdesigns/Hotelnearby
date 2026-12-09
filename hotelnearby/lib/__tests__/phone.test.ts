import { describe, expect, it } from 'vitest';
import { formatLocal, normalizeNgPhone, telLink, whatsappLink } from '@/lib/phone';

const normalized = '+2348031234567';

describe('normalizeNgPhone', () => {
  it.each([
    ['08031234567', '+2348031234567'],
    ['8031234567', '+2348031234567'],
    ['2348031234567', '+2348031234567'],
    ['+234 803 123 4567', '+2348031234567'],
    ['0803-123-4567', '+2348031234567'],
    ['+234(803)123-4567', '+2348031234567'],
    ['09012345678', '+2349012345678'],
    ['07012345678', '+2347012345678'],
    ['08123456789', '+2348123456789'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeNgPhone(input)).toBe(expected);
  });

  it.each([
    '',
    '12345',
    '0803123456',
    '080312345678',
    '06031234567',
    '0803123456a',
    '+1 803 123 4567',
    '2346031234567',
    '234803123456',
    '23480312345678',
  ])('rejects invalid number %s', (input) => {
    expect(normalizeNgPhone(input)).toBeNull();
  });
});

describe('phone link helpers', () => {
  it('formats an E.164 number locally', () => expect(formatLocal(normalized)).toBe('0803 123 4567'));
  it('builds a WhatsApp URL with encoded message text', () => {
    expect(whatsappLink(normalized, 'Hello Hotel & welcome')).toBe(
      'https://wa.me/2348031234567?text=Hello%20Hotel%20%26%20welcome',
    );
  });
  it('builds a WhatsApp URL without an empty text parameter', () => {
    expect(whatsappLink(normalized)).toBe('https://wa.me/2348031234567');
  });
  it('builds a telephone link', () => expect(telLink(normalized)).toBe('tel:+2348031234567'));
  it('returns null for invalid input', () => {
    expect(formatLocal('not a phone')).toBeNull();
    expect(whatsappLink('not a phone')).toBeNull();
    expect(telLink('not a phone')).toBeNull();
  });
});
