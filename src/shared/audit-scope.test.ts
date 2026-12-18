import { describe, expect, it } from "vitest";
import {
  isUrlInAuditScope,
  normalizeAuditPathPrefix,
} from "@/shared/audit-scope";

describe("normalizeAuditPathPrefix", () => {
  it("returns null for empty, whitespace, or root path", () => {
    expect(normalizeAuditPathPrefix(undefined)).toBeNull();
    expect(normalizeAuditPathPrefix("")).toBeNull();
    expect(normalizeAuditPathPrefix("   ")).toBeNull();
    expect(normalizeAuditPathPrefix("/")).toBeNull();
  });

  it("normalizes missing leading slash, duplicate slashes, and trailing slash", () => {
    expect(normalizeAuditPathPrefix("blog")).toBe("/blog");
    expect(normalizeAuditPathPrefix("/blog/")).toBe("/blog");
    expect(normalizeAuditPathPrefix("//en//docs///")).toBe("/en/docs");
    expect(normalizeAuditPathPrefix("https://example.com/blog/posts/?a=1")).toBe(
      "/blog/posts",
    );
  });
});

describe("isUrlInAuditScope", () => {
  it("allows all URLs when scope is null", () => {
    expect(isUrlInAuditScope("https://example.com/anything", null)).toBe(true);
  });

  it("matches exact folder and descendants without partial-segment collisions", () => {
    expect(isUrlInAuditScope("https://example.com/blog", "/blog")).toBe(true);
    expect(isUrlInAuditScope("https://example.com/blog/", "/blog")).toBe(true);
    expect(
      isUrlInAuditScope("https://example.com/blog/post-1", "/blog"),
    ).toBe(true);
    expect(isUrlInAuditScope("https://example.com/blogger", "/blog")).toBe(
      false,
    );
    expect(isUrlInAuditScope("https://example.com/about", "/blog")).toBe(false);
  });
});
