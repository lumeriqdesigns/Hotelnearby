import { describe, expect, it } from 'vitest';
import { REDACTED_WEBHOOK_PAYLOAD } from './webhook-retention';

describe('Paystack webhook retention', () => {
  it('retains only a redaction marker after successful or terminal processing', () => {
    expect(REDACTED_WEBHOOK_PAYLOAD).toEqual({ redacted: true });
    expect(Object.keys(REDACTED_WEBHOOK_PAYLOAD)).toEqual(['redacted']);
  });
});
