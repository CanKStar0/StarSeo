import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { aiPrompts, aiTrackers, auditLighthouseResults } from "@/db/schema";
import { AuditRepository } from "@/server/features/audit/repositories/AuditRepository";
import { getIssueTypePageCountsForAudit } from "@/server/features/audit/repositories/auditSummaryQueries";
import { loadAiTrend } from "@/server/features/ai-visibility/services/aiVisibilityTrend";
import { GscConnectionRepository } from "@/server/features/gsc/repositories/GscConnectionRepository";
import { GscService } from "@/server/features/gsc/services/GscService";
import { RankTrackingRepository } from "@/server/features/rank-tracking/repositories/RankTrackingRepository";
import { getLatestResults } from "@/server/features/rank-tracking/services/rankTrackingResults";
import { ReportService } from "@/server/features/reports/services/ReportService";
import { AUDIT_ISSUE_TYPES } from "@/shared/audit-issues";
import type {
  GenerateClientReportInput,
  ReportLanguage,
} from "@/types/schemas/reports";

export type ReportCopy = {
  reportSubtitle: string;
  preparedFor: string;
  preparedBy: string;
  dateLabel: string;
  executiveSummary: string;
  summaryNoData: string;
  sectionAudit: string;
  pagesCrawled: string;
  criticalIssues: string;
  warningIssues: string;
  performanceScore: string;
  seoScore: string;
  topIssuesHeading: string;
  colIssue: string;
  colSeverity: string;
  colAffectedPages: string;
  colAction: string;
  noAuditData: string;
  sectionRank: string;
  trackedKeywords: string;
  avgPosition: string;
  top10Keywords: string;
  improvedKeywords: string;
  declinedKeywords: string;
  noRankData: string;
  sectionAi: string;
  promptsTracked: string;
  mentionRate: string;
  citationRate: string;
  noAiData: string;
  sectionGsc: string;
  gscClicks: string;
  gscImpressions: string;
  gscCtr: string;
  gscAvgPos: string;
  noGscData: string;
  severityCritical: string;
  severityWarning: string;
  severityInfo: string;
  footerGenerated: string;
  titleTemplate: (domain: string, date: string) => string;
};

const REPORT_COPY: Record<ReportLanguage, ReportCopy> = {
  tr: {
    reportSubtitle: "Kapsamlı SEO & GEO (AI Görünürlük) Raporu",
    preparedFor: "Hazırlanan",
    preparedBy: "Hazırlayan",
    dateLabel: "Rapor Tarihi",
    executiveSummary: "Yönetici Özeti",
    summaryNoData:
      "Bu rapor projenin mevcut verilerinden derlenmiştir. Daha derin analiz için Site Audit, Rank Tracking ve AI Görünürlük taramalarını çalıştırabilirsiniz.",
    sectionAudit: "1. Teknik Site Sağlığı (Site Audit)",
    pagesCrawled: "Taranan Sayfa",
    criticalIssues: "Kritik Sorun",
    warningIssues: "Uyarı",
    performanceScore: "Ort. Performans",
    seoScore: "Ort. SEO Skoru",
    topIssuesHeading: "Öncelikli Teknik Bulgular & Aksiyonlar",
    colIssue: "Sorun",
    colSeverity: "Önem",
    colAffectedPages: "Etkilenen Sayfa",
    colAction: "Önerilen Aksiyon",
    noAuditData: "Henüz tamamlanmış bir Site Audit verisi bulunmuyor.",
    sectionRank: "2. Organik Sıralama Takibi (Rank Tracking)",
    trackedKeywords: "Takip Edilen Kelime",
    avgPosition: "Ort. Pozisyon",
    top10Keywords: "İlk 10'daki Kelime",
    improvedKeywords: "Yükselen",
    declinedKeywords: "Gerileyen",
    noRankData: "Aktif bir sıralama takip listesi bulunmuyor.",
    sectionAi: "3. AI Görünürlük (GEO — ChatGPT / Gemini)",
    promptsTracked: "İzlenen Prompt",
    mentionRate: "Marka Geçme Oranı",
    citationRate: "Kaynak Gösterilme",
    noAiData: "Henüz AI Görünürlük verisi toplanmamış.",
    sectionGsc: "4. Google Search Console (Son 28 Gün)",
    gscClicks: "Toplam Tıklama",
    gscImpressions: "Gösterim",
    gscCtr: "Ortalama TO (CTR)",
    gscAvgPos: "Ortalama Pozisyon",
    noGscData: "Bu projede bağlı Google Search Console verisi bulunamadı.",
    severityCritical: "Kritik",
    severityWarning: "Uyarı",
    severityInfo: "Bilgi",
    footerGenerated: "Bu rapor otomatik olarak oluşturulmuştur.",
    titleTemplate: (domain, date) => `${domain} — SEO & GEO Raporu (${date})`,
  },
  en: {
    reportSubtitle: "Comprehensive SEO & GEO (AI Visibility) Report",
    preparedFor: "Prepared for",
    preparedBy: "Prepared by",
    dateLabel: "Report Date",
    executiveSummary: "Executive Summary",
    summaryNoData:
      "This report is compiled from existing project data. Run Site Audit, Rank Tracking, and AI Visibility checks for deeper coverage.",
    sectionAudit: "1. Technical Site Health (Site Audit)",
    pagesCrawled: "Pages Crawled",
    criticalIssues: "Critical Issues",
    warningIssues: "Warnings",
    performanceScore: "Avg. Performance",
    seoScore: "Avg. SEO Score",
    topIssuesHeading: "Priority Technical Findings & Actions",
    colIssue: "Issue",
    colSeverity: "Severity",
    colAffectedPages: "Affected Pages",
    colAction: "Recommended Action",
    noAuditData: "No completed Site Audit data is available yet.",
    sectionRank: "2. Organic Rank Tracking",
    trackedKeywords: "Tracked Keywords",
    avgPosition: "Avg. Position",
    top10Keywords: "Top 10 Keywords",
    improvedKeywords: "Improved",
    declinedKeywords: "Declined",
    noRankData: "No active rank tracking configuration found.",
    sectionAi: "3. AI Visibility (GEO — ChatGPT / Gemini)",
    promptsTracked: "Tracked Prompts",
    mentionRate: "Brand Mention Rate",
    citationRate: "Citation Rate",
    noAiData: "No AI Visibility data collected yet.",
    sectionGsc: "4. Google Search Console (Last 28 Days)",
    gscClicks: "Total Clicks",
    gscImpressions: "Impressions",
    gscCtr: "Average CTR",
    gscAvgPos: "Average Position",
    noGscData: "No connected Google Search Console data found for this project.",
    severityCritical: "Critical",
    severityWarning: "Warning",
    severityInfo: "Info",
    footerGenerated: "Generated automatically.",
    titleTemplate: (domain, date) => `${domain} — SEO & GEO Report (${date})`,
  },
};

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function fmtNum(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return val.toLocaleString("en-US");
}

function fmtPct(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return `${Math.round(val * 10) / 10}%`;
}

export type ClientReportData = {
  domain: string;
  projectName: string;
  dateIso: string;
  audit: {
    pagesCrawled: number;
    critical: number;
    warning: number;
    avgPerformance: number | null;
    avgSeo: number | null;
    topIssues: Array<{
      title: string;
      severity: "critical" | "warning" | "info";
      pages: number;
      action: string;
    }>;
  } | null;
  rank: {
    tracked: number;
    avgPosition: number | null;
    top10: number;
    improved: number;
    declined: number;
  } | null;
  ai: {
    promptsTracked: number;
    mentionRate: number | null;
    citationRate: number | null;
  } | null;
  gsc: {
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
  } | null;
};

export function renderClientReportHtml(
  data: ClientReportData,
  options: {
    language: ReportLanguage;
    clientName?: string;
    brandName: string;
    brandLogoUrl?: string;
    contactLine?: string;
    accentColor: string;
    includeSections: {
      audit: boolean;
      rankTracking: boolean;
      aiVisibility: boolean;
      gsc: boolean;
    };
  },
): string {
  const c = REPORT_COPY[options.language];
  const accent = /^#[0-9a-fA-F]{6}$/.test(options.accentColor)
    ? options.accentColor
    : "#2563eb";
  const brand = escapeHtml(options.brandName);
  const client = escapeHtml(options.clientName || data.domain);
  const domain = escapeHtml(data.domain);
  const contact = options.contactLine ? escapeHtml(options.contactLine) : "";
  const logoHtml = options.brandLogoUrl
    ? `<img src="${escapeHtml(options.brandLogoUrl)}" alt="${brand}" class="brand-logo" />`
    : `<div class="brand-badge">${brand.slice(0, 2).toUpperCase()}</div>`;

  const severityLabel = (s: "critical" | "warning" | "info") =>
    s === "critical"
      ? c.severityCritical
      : s === "warning"
        ? c.severityWarning
        : c.severityInfo;

  const auditSection = options.includeSections.audit
    ? `<section class="card">
        <h2>${escapeHtml(c.sectionAudit)}</h2>
        ${
          data.audit
            ? `<div class="kpis">
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.pagesCrawled)}</span><span class="kpi-value">${fmtNum(data.audit.pagesCrawled)}</span></div>
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.criticalIssues)}</span><span class="kpi-value danger">${fmtNum(data.audit.critical)}</span></div>
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.warningIssues)}</span><span class="kpi-value warn">${fmtNum(data.audit.warning)}</span></div>
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.performanceScore)}</span><span class="kpi-value">${data.audit.avgPerformance ?? "—"}</span></div>
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.seoScore)}</span><span class="kpi-value">${data.audit.avgSeo ?? "—"}</span></div>
              </div>
              ${
                data.audit.topIssues.length > 0
                  ? `<h3>${escapeHtml(c.topIssuesHeading)}</h3>
                    <table>
                      <thead>
                        <tr>
                          <th>${escapeHtml(c.colIssue)}</th>
                          <th>${escapeHtml(c.colSeverity)}</th>
                          <th class="num">${escapeHtml(c.colAffectedPages)}</th>
                          <th>${escapeHtml(c.colAction)}</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${data.audit.topIssues
                          .map(
                            (issue) => `<tr>
                              <td><strong>${escapeHtml(issue.title)}</strong></td>
                              <td><span class="pill ${issue.severity}">${escapeHtml(severityLabel(issue.severity))}</span></td>
                              <td class="num">${fmtNum(issue.pages)}</td>
                              <td>${escapeHtml(issue.action)}</td>
                            </tr>`,
                          )
                          .join("")}
                      </tbody>
                    </table>`
                  : ""
              }`
            : `<p class="muted">${escapeHtml(c.noAuditData)}</p>`
        }
      </section>`
    : "";

  const rankSection = options.includeSections.rankTracking
    ? `<section class="card">
        <h2>${escapeHtml(c.sectionRank)}</h2>
        ${
          data.rank
            ? `<div class="kpis">
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.trackedKeywords)}</span><span class="kpi-value">${fmtNum(data.rank.tracked)}</span></div>
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.avgPosition)}</span><span class="kpi-value">${data.rank.avgPosition ?? "—"}</span></div>
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.top10Keywords)}</span><span class="kpi-value">${fmtNum(data.rank.top10)}</span></div>
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.improvedKeywords)}</span><span class="kpi-value ok">+${fmtNum(data.rank.improved)}</span></div>
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.declinedKeywords)}</span><span class="kpi-value danger">-${fmtNum(data.rank.declined)}</span></div>
              </div>`
            : `<p class="muted">${escapeHtml(c.noRankData)}</p>`
        }
      </section>`
    : "";

  const aiSection = options.includeSections.aiVisibility
    ? `<section class="card">
        <h2>${escapeHtml(c.sectionAi)}</h2>
        ${
          data.ai
            ? `<div class="kpis">
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.promptsTracked)}</span><span class="kpi-value">${fmtNum(data.ai.promptsTracked)}</span></div>
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.mentionRate)}</span><span class="kpi-value">${fmtPct(data.ai.mentionRate)}</span></div>
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.citationRate)}</span><span class="kpi-value">${fmtPct(data.ai.citationRate)}</span></div>
              </div>`
            : `<p class="muted">${escapeHtml(c.noAiData)}</p>`
        }
      </section>`
    : "";

  const gscSection = options.includeSections.gsc
    ? `<section class="card">
        <h2>${escapeHtml(c.sectionGsc)}</h2>
        ${
          data.gsc
            ? `<div class="kpis">
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.gscClicks)}</span><span class="kpi-value">${fmtNum(data.gsc.clicks)}</span></div>
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.gscImpressions)}</span><span class="kpi-value">${fmtNum(data.gsc.impressions)}</span></div>
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.gscCtr)}</span><span class="kpi-value">${fmtPct(data.gsc.ctr * 100)}</span></div>
                <div class="kpi"><span class="kpi-label">${escapeHtml(c.gscAvgPos)}</span><span class="kpi-value">${Math.round(data.gsc.position * 10) / 10}</span></div>
              </div>`
            : `<p class="muted">${escapeHtml(c.noGscData)}</p>`
        }
      </section>`
    : "";

  return `<!DOCTYPE html>
<html lang="${options.language}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(c.titleTemplate(data.domain, data.dateIso))}</title>
  <style>
    :root { --accent: ${accent}; --bg: #f8fafc; --surface: #ffffff; --text: #0f172a; --muted: #64748b; --border: #e2e8f0; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--text); line-height: 1.5; }
    .container { max-width: 960px; margin: 0 auto; padding: 32px 20px 56px; }
    header { background: var(--surface); border: 1px solid var(--border); border-top: 5px solid var(--accent); border-radius: 12px; padding: 28px; margin-bottom: 24px; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 16px; align-items: center; }
    .brand-row { display: flex; align-items: center; gap: 12px; }
    .brand-badge { width: 42px; height: 42px; border-radius: 10px; background: var(--accent); color: #fff; font-weight: 700; display: flex; align-items: center; justify-content: center; letter-spacing: 0.05em; }
    .brand-logo { max-height: 42px; max-width: 140px; object-fit: contain; }
    h1 { margin: 8px 0 4px; font-size: 24px; line-height: 1.25; }
    .subtitle { color: var(--muted); font-size: 14px; margin: 0; }
    .meta { text-align: right; font-size: 13px; color: var(--muted); }
    .meta strong { color: var(--text); }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 24px; margin-bottom: 20px; page-break-inside: avoid; }
    h2 { margin: 0 0 16px; font-size: 18px; color: var(--text); border-bottom: 1px solid var(--border); padding-bottom: 10px; }
    h3 { margin: 20px 0 10px; font-size: 14px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; }
    .kpi { border: 1px solid var(--border); border-radius: 10px; padding: 14px; background: #f8fafc; }
    .kpi-label { display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px; }
    .kpi-value { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .kpi-value.ok { color: #15803d; }
    .kpi-value.warn { color: #b45309; }
    .kpi-value.danger { color: #b91c1c; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }
    th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid var(--border); vertical-align: top; }
    th { font-size: 12px; color: var(--muted); font-weight: 600; }
    th.num, td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .pill { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; }
    .pill.critical { background: #fee2e2; color: #991b1b; }
    .pill.warning { background: #fef3c7; color: #92400e; }
    .pill.info { background: #e0f2fe; color: #075985; }
    .muted { color: var(--muted); font-size: 14px; margin: 0; }
    footer { text-align: center; font-size: 12px; color: var(--muted); margin-top: 28px; }
    @media print { body { background: #fff; } .container { padding: 0; max-width: none; } header, .card { box-shadow: none; break-inside: avoid; } }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div>
        <div class="brand-row">
          ${logoHtml}
          <div>
            <strong>${brand}</strong>
            ${contact ? `<div class="subtitle">${contact}</div>` : ""}
          </div>
        </div>
        <h1>${domain}</h1>
        <p class="subtitle">${escapeHtml(c.reportSubtitle)}</p>
      </div>
      <div class="meta">
        <div>${escapeHtml(c.preparedFor)}: <strong>${client}</strong></div>
        <div>${escapeHtml(c.preparedBy)}: <strong>${brand}</strong></div>
        <div>${escapeHtml(c.dateLabel)}: <strong>${escapeHtml(data.dateIso)}</strong></div>
      </div>
    </header>

    <section class="card">
      <h2>${escapeHtml(c.executiveSummary)}</h2>
      <p class="muted">${escapeHtml(c.summaryNoData)}</p>
    </section>

    ${auditSection}
    ${rankSection}
    ${aiSection}
    ${gscSection}

    <footer>
      ${brand}${contact ? ` &middot; ${contact}` : ""} &middot; ${escapeHtml(c.footerGenerated)}
    </footer>
  </div>
</body>
</html>`;
}

async function gatherAuditData(
  projectId: string,
): Promise<ClientReportData["audit"]> {
  const latest = await AuditRepository.getLatestAuditForProject(projectId);
  if (!latest || latest.status !== "completed") return null;

  const [issueCounts, lhRows] = await Promise.all([
    getIssueTypePageCountsForAudit(latest.id),
    db
      .select({
        performanceScore: auditLighthouseResults.performanceScore,
        seoScore: auditLighthouseResults.seoScore,
      })
      .from(auditLighthouseResults)
      .where(
        and(
          eq(auditLighthouseResults.auditId, latest.id),
          isNotNull(auditLighthouseResults.performanceScore),
        ),
      ),
  ]);

  let critical = 0;
  let warning = 0;
  for (const item of issueCounts) {
    if (item.severity === "critical") critical += Number(item.pages);
    else if (item.severity === "warning") warning += Number(item.pages);
  }

  let perfSum = 0;
  let perfCount = 0;
  let seoSum = 0;
  let seoCount = 0;
  for (const row of lhRows) {
    if (row.performanceScore !== null) {
      perfSum += row.performanceScore;
      perfCount += 1;
    }
    if (row.seoScore !== null) {
      seoSum += row.seoScore;
      seoCount += 1;
    }
  }

  const severityOrder = { critical: 0, warning: 1, info: 2 } as const;
  const topIssues = [...issueCounts]
    .sort((a, b) => {
      const sa = severityOrder[a.severity as keyof typeof severityOrder] ?? 3;
      const sb = severityOrder[b.severity as keyof typeof severityOrder] ?? 3;
      if (sa !== sb) return sa - sb;
      return Number(b.pages) - Number(a.pages);
    })
    .slice(0, 10)
    .map((item) => {
      const descriptor =
        AUDIT_ISSUE_TYPES[item.issueType as keyof typeof AUDIT_ISSUE_TYPES];
      return {
        title: descriptor?.title ?? item.issueType,
        severity: (descriptor?.severity ?? item.severity) as
          | "critical"
          | "warning"
          | "info",
        pages: Number(item.pages),
        action: descriptor?.howToFix ?? "",
      };
    });

  return {
    pagesCrawled: latest.pagesCrawled,
    critical,
    warning,
    avgPerformance: perfCount > 0 ? Math.round(perfSum / perfCount) : null,
    avgSeo: seoCount > 0 ? Math.round(seoSum / seoCount) : null,
    topIssues,
  };
}

async function gatherRankData(
  projectId: string,
): Promise<ClientReportData["rank"]> {
  const configs = await RankTrackingRepository.getConfigsForProject(projectId);
  const active = configs.filter((c) => c.isActive);
  if (active.length === 0) return null;

  let tracked = 0;
  let posSum = 0;
  let posCount = 0;
  let top10 = 0;
  let improved = 0;
  let declined = 0;

  for (const config of active) {
    const { rows } = await getLatestResults(config.id, projectId, "7d");
    tracked += rows.length;
    for (const row of rows) {
      const pos = row.desktop.position ?? row.mobile.position;
      const prev = row.desktop.previousPosition ?? row.mobile.previousPosition;
      if (pos !== null) {
        posSum += pos;
        posCount += 1;
        if (pos <= 10) top10 += 1;
      }
      if (pos !== null && prev !== null) {
        if (pos < prev) improved += 1;
        else if (pos > prev) declined += 1;
      }
    }
  }

  return {
    tracked,
    avgPosition: posCount > 0 ? Math.round((posSum / posCount) * 10) / 10 : null,
    top10,
    improved,
    declined,
  };
}

async function gatherAiData(projectId: string): Promise<ClientReportData["ai"]> {
  const [promptRows, trend] = await Promise.all([
    db
      .select({ id: aiPrompts.id })
      .from(aiPrompts)
      .innerJoin(aiTrackers, eq(aiTrackers.id, aiPrompts.trackerId))
      .where(
        and(
          eq(aiTrackers.projectId, projectId),
          eq(aiPrompts.archived, false),
        ),
      ),
    loadAiTrend({ projectId, days: 28 }),
  ]);

  if (promptRows.length === 0 && trend.runs.length === 0) return null;
  return {
    promptsTracked: promptRows.length,
    mentionRate: trend.mentions.current,
    citationRate: trend.citations.current,
  };
}

async function gatherGscData(
  projectId: string,
): Promise<ClientReportData["gsc"]> {
  try {
    const connection = await GscConnectionRepository.getByProjectId(projectId);
    if (!connection) return null;
    const end = new Date();
    const start = new Date(end.getTime() - 27 * 86_400_000);
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    const perf = await GscService.getPerformance({
      projectId,
      startDate: fmt(start),
      endDate: fmt(end),
      dimensions: ["date"],
    });
    if (!perf.rows.length) return null;
    let clicks = 0;
    let impressions = 0;
    let weightedPos = 0;
    for (const r of perf.rows) {
      clicks += r.clicks;
      impressions += r.impressions;
      weightedPos += r.position * r.impressions;
    }
    return {
      clicks,
      impressions,
      ctr: impressions > 0 ? clicks / impressions : 0,
      position: impressions > 0 ? weightedPos / impressions : 0,
    };
  } catch {
    return null;
  }
}

export const ClientReportGeneratorService = {
  async generateAndSave(input: {
    projectId: string;
    organizationId: string;
    userId: string;
    projectName: string;
    domain: string;
    options: GenerateClientReportInput;
  }): Promise<{ reportId: string; title: string; htmlBytes: number }> {
    const [audit, rank, ai, gsc] = await Promise.all([
      input.options.includeSections.audit
        ? gatherAuditData(input.projectId)
        : Promise.resolve(null),
      input.options.includeSections.rankTracking
        ? gatherRankData(input.projectId)
        : Promise.resolve(null),
      input.options.includeSections.aiVisibility
        ? gatherAiData(input.projectId)
        : Promise.resolve(null),
      input.options.includeSections.gsc
        ? gatherGscData(input.projectId)
        : Promise.resolve(null),
    ]);

    const now = new Date();
    const dateIso = now.toISOString().slice(0, 10);
    const timeTag = now.toISOString().slice(11, 16).replace(":", "");
    const baseTitle = REPORT_COPY[input.options.language].titleTemplate(
      input.domain,
      `${dateIso} ${timeTag}`,
    );

    const html = renderClientReportHtml(
      {
        domain: input.domain,
        projectName: input.projectName,
        dateIso,
        audit,
        rank,
        ai,
        gsc,
      },
      {
        language: input.options.language,
        clientName: input.options.clientName,
        brandName: input.options.brandName,
        brandLogoUrl: input.options.brandLogoUrl,
        contactLine: input.options.contactLine,
        accentColor: input.options.accentColor,
        includeSections: input.options.includeSections,
      },
    );

    const saved = await ReportService.saveReport({
      projectId: input.projectId,
      organizationId: input.organizationId,
      title: baseTitle.slice(0, 120),
      summary: `Auto-generated ${input.options.language.toUpperCase()} white-label SEO & GEO report for ${input.domain}.`,
      html,
      skill: "client-report-generator",
      createdBy: input.options.brandName,
      createdByUserId: input.userId,
    });

    return {
      reportId: saved.reportId,
      title: saved.title,
      htmlBytes: saved.htmlBytes,
    };
  },
};
