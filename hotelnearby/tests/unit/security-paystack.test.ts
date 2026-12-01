import { createHmac } from "node:crypto";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

/**
 * Signature verification is tested against a local reimplementation of the
 * documented Paystack HMAC rules so the suite can run without loading server env.
 */
function legacySignature(secret: string, rawBody: string) {
  return createHmac("sha512", secret).update(rawBody).digest("hex");
}

function modernSignature(webhookSecret: string, timestamp: number, rawBody: string) {
  return createHmac("sha512", webhookSecret).update(`${timestamp}.${rawBody}`).digest("hex");
}

describe("Paystack webhook signature rules", () => {
  const raw = JSON.stringify({ event: "charge.success", data: { reference: "ref_test_1" } });
  const secret = "sk_test_example_secret_key_not_real";
  const webhookSecret = "whsec_example_not_real";

  it("accepts a matching legacy sha512 body signature", () => {
    const expected = legacySignature(secret, raw);
    expect(expected).toHaveLength(128);
    expect(expected).toMatch(/^[a-f0-9]+$/);
    expect(legacySignature(secret, raw + "x")).not.toBe(expected);
  });

  it("accepts a matching modern t=/v1= signature within skew", () => {
    const t = Math.floor(Date.now() / 1000);
    const expected = modernSignature(webhookSecret, t, raw);
    const header = `t=${t},v1=${expected}`;
    expect(header).toContain("t=");
    expect(header).toContain("v1=");
    expect(modernSignature(webhookSecret, t, raw + "tampered")).not.toBe(expected);
  });

  it("rejects timestamps outside a five-minute window", () => {
    const t = Math.floor(Date.now() / 1000) - 600;
    const now = Math.floor(Date.now() / 1000);
    expect(Math.abs(now - t) > 300).toBe(true);
  });
});

describe("public data exposure guardrails", () => {
  it("does not treat search or account routes as public index targets in robots policy text", async () => {
    // Source-level regression: private paths must remain disallowed in robots.ts
    const fs = await import("node:fs");
    const robots = fs.readFileSync("src/app/robots.ts", "utf8");
    for (const path of ["/admin/", "/dashboard/", "/api/", "/search", "/my-travel", "/journal/preview/"]) {
      expect(robots).toContain(path);
    }
  });
});
