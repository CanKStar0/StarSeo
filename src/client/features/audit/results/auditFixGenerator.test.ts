import { describe, expect, it } from "vitest";
import { generateAuditFixSnippets } from "@/client/features/audit/results/auditFixGenerator";

describe("generateAuditFixSnippets", () => {
  it("generates HTML and Next.js metadata snippets for missing title", () => {
    const snippets = generateAuditFixSnippets(
      "missing-title",
      "https://example.com/seo-services",
    );
    expect(snippets).not.toBeNull();
    expect(snippets?.map((s) => s.id)).toEqual(["html", "nextjs"]);
    expect(snippets?.[0]?.code).toContain("<title>Seo Services");
  });

  it("generates URL-specific canonical tag", () => {
    const snippets = generateAuditFixSnippets(
      "missing-canonical",
      "https://example.com/pricing",
    );
    expect(snippets?.[0]?.code).toBe(
      '<link rel="canonical" href="https://example.com/pricing" />',
    );
  });

  it("generates 301 redirect snippets using details.targetUrl when present", () => {
    const snippets = generateAuditFixSnippets(
      "broken-internal-link",
      "https://example.com/page",
      { targetUrl: "https://example.com/old-slug" },
    );
    expect(snippets?.[0]?.code).toContain('source: "/old-slug"');
    expect(snippets?.[1]?.code).toContain("location = /old-slug");
  });

  it("returns null for unsupported issue types", () => {
    expect(
      generateAuditFixSnippets("unknown-issue-xyz", "https://example.com/"),
    ).toBeNull();
  });
});
