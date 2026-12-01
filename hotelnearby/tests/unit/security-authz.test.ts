import { describe, expect, it } from "vitest";
import { isPublishReady } from "@/features/journal/rules";
import { compareLimitReached, MAX_COMPARISON_PROPERTIES } from "@/features/visitor/rules";

describe("content publish quality gates", () => {
  it("blocks thin journal articles without SEO or image alt", () => {
    expect(
      isPublishReady({
        bodyMarkdown: "short",
        seoDescription: "A valid SEO description for testing gates.",
        featuredImageUrl: "https://example.com/a.jpg",
        featuredImageAlt: "Alt",
      }),
    ).toBe(false);
  });

  it("allows articles that meet length, SEO and image requirements", () => {
    expect(
      isPublishReady({
        bodyMarkdown: "x".repeat(520),
        seoDescription: "Practical accommodation guidance for visitors researching stays in Ilorin.",
        featuredImageUrl: "https://cdn.example.com/cover.jpg",
        featuredImageAlt: "Street view in Ilorin",
      }),
    ).toBe(true);
  });
});

describe("visitor comparison limits", () => {
  it("allows up to four compared properties", () => {
    expect(MAX_COMPARISON_PROPERTIES).toBe(4);
    expect(compareLimitReached(3)).toBe(false);
    expect(compareLimitReached(4)).toBe(true);
  });
});
