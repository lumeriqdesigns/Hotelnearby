/** Keep dedupe/status metadata after processing, but discard customer and credential fields. */
export const REDACTED_WEBHOOK_PAYLOAD = { redacted: true } as const;
