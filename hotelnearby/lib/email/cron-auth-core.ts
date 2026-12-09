import { timingSafeEqual } from 'node:crypto';

export function matchesCronSecret(supplied: string | null | undefined, expected: string | undefined): boolean {
  if (!supplied || !expected) return false;
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer);
}
