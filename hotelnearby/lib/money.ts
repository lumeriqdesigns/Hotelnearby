const nairaFormatter = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
});

/** Convert integer kobo to naira for calculations and display. */
export function koboToNaira(kobo: number): number {
  assertFinite(kobo, 'kobo');
  if (!Number.isInteger(kobo)) throw new TypeError('kobo must be an integer.');
  return kobo / 100;
}

/** Convert naira to integer kobo, rounding to the nearest kobo. */
export function nairaToKobo(naira: number): number {
  assertFinite(naira, 'naira');
  return Math.round((naira + Math.sign(naira) * Number.EPSILON) * 100);
}

/** Format an integer kobo amount as whole Nigerian naira. */
export function formatNaira(kobo: number): string {
  return nairaFormatter.format(koboToNaira(kobo));
}

function assertFinite(value: number, name: string): void {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number.`);
  }
}
