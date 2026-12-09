const NIGERIAN_MOBILE = /^[789]\d{9}$/;

/** Normalize common Nigerian mobile formats to E.164 (+234XXXXXXXXXX). */
export function normalizeNgPhone(input: string): string | null {
  const value = input.trim();
  if (!value || !/^\+?[\d\s().-]+$/.test(value)) return null;

  let digits = value.replace(/[\s().-]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);

  if (digits.startsWith('234')) {
    digits = digits.slice(3);
  } else if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  if (!NIGERIAN_MOBILE.test(digits)) return null;
  return `+234${digits}`;
}

/** Format a valid Nigerian E.164 mobile number for local display. */
export function formatLocal(e164: string): string | null {
  const normalized = normalizeNgPhone(e164);
  if (!normalized) return null;
  const digits = normalized.slice(4);
  return `0${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}

/** Build a WhatsApp deep link without exposing or changing the stored E.164 value. */
export function whatsappLink(e164: string, message?: string): string | null {
  const normalized = normalizeNgPhone(e164);
  if (!normalized) return null;
  const digits = normalized.slice(1);
  return message
    ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${digits}`;
}

/** Build a telephone link for a valid Nigerian E.164 mobile number. */
export function telLink(e164: string): string | null {
  const normalized = normalizeNgPhone(e164);
  return normalized ? `tel:${normalized}` : null;
}
