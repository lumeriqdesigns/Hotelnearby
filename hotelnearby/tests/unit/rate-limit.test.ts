import { describe, expect, it } from "vitest";
import { rateLimit } from "@/lib/security/rate-limit";

describe("rateLimit", () => {
  it("allows traffic under the limit and blocks after", () => {
    const key = `test-${Date.now()}-${Math.random()}`;
    const windowMs = 60_000;
    const limit = 3;

    expect(rateLimit({ key, limit, windowMs }).allowed).toBe(true);
    expect(rateLimit({ key, limit, windowMs }).allowed).toBe(true);
    expect(rateLimit({ key, limit, windowMs }).allowed).toBe(true);
    const blocked = rateLimit({ key, limit, windowMs });
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });
});
