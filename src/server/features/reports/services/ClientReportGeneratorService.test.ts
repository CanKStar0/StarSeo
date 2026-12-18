import { vi } from "vitest";
import { describe, expect, it } from "vitest";

vi.mock("@/db", () => ({ db: {} }));
vi.mock("@/db/schema", () => ({
  aiPrompts: {},
  aiTrackers: {},
  auditLighthouseResults: {},
}));
vi.mock("@/server/features/audit/repositories/AuditRepository", () => ({
  AuditRepository: {},
}));
vi.mock("@/server/features/audit/repositories/auditSummaryQueries", () => ({
  getIssueTypePageCountsForAudit: vi.fn(),
}));
vi.mock("@/server/features/ai-visibility/services/aiVisibilityTrend", () => ({
  loadAiTrend: vi.fn(),
}));
vi.mock("@/server/features/gsc/repositories/GscConnectionRepository", () => ({
  GscConnectionRepository: {},
}));
vi.mock("@/server/features/gsc/services/GscService", () => ({
  GscService: {},
}));
vi.mock(
  "@/server/features/rank-tracking/repositories/RankTrackingRepository",
  () => ({ RankTrackingRepository: {} }),
);
vi.mock(
  "@/server/features/rank-tracking/services/rankTrackingResults",
  () => ({ getLatestResults: vi.fn() }),
);
vi.mock("@/server/features/reports/services/ReportService", () => ({
  ReportService: {},
}));

import {
  renderClientReportHtml,
  type ClientReportData,
} from "@/server/features/reports/services/ClientReportGeneratorService";

const baseData: ClientReportData = {
  domain: "example.com",
  projectName: "Example",
  dateIso: "2026-12-19",
  audit: {
    pagesCrawled: 120,
    critical: 3,
    warning: 7,
    avgPerformance: 88,
    avgSeo: 92,
    topIssues: [
      {
        title: "Missing title tag",
        severity: "critical",
        pages: 3,
        action: "Add a unique <title>.",
      },
    ],
  },
  rank: {
    tracked: 25,
    avgPosition: 11.4,
    top10: 9,
    improved: 6,
    declined: 2,
  },
  ai: {
    promptsTracked: 10,
    mentionRate: 40,
    citationRate: 20,
  },
  gsc: {
    clicks: 350,
    impressions: 12400,
    ctr: 0.0282,
    position: 14.3,
  },
};

describe("renderClientReportHtml", () => {
  it("renders a valid self-contained Turkish white-label HTML report", () => {
    const html = renderClientReportHtml(baseData, {
      language: "tr",
      clientName: "Müşteri A.Ş.",
      brandName: "Can Digital",
      contactLine: "can@example.com",
      accentColor: "#16a34a",
      includeSections: {
        audit: true,
        rankTracking: true,
        aiVisibility: true,
        gsc: true,
      },
    });
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html.endsWith("</html>")).toBe(true);
    expect(html).toContain('lang="tr"');
    expect(html).toContain("Can Digital");
    expect(html).toContain("Müşteri A.Ş.");
    expect(html).toContain("#16a34a");
    expect(html).toContain("Teknik Site Sağlığı");
    expect(html).toContain("AI Görünürlük");
  });

  it("renders English report and escapes XSS payloads in user fields", () => {
    const html = renderClientReportHtml(baseData, {
      language: "en",
      clientName: '<script>alert("xss")</script>',
      brandName: "Agency <b>Pro</b>",
      contactLine: "hi@agency.test",
      accentColor: "invalid-color",
      includeSections: {
        audit: true,
        rankTracking: false,
        aiVisibility: false,
        gsc: false,
      },
    });
    expect(html).toContain('lang="en"');
    expect(html).toContain("Technical Site Health");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
    expect(html).toContain("--accent: #2563eb;");
    expect(html).not.toContain("Organic Rank Tracking");
  });
});
