import { and, count, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  aiPrompts,
  aiTrackers,
  auditIssues,
  audits,
  ga4Connections,
  gscConnections,
  rankTrackingConfigs,
  rankTrackingKeywords,
  savedKeywords,
} from "@/db/schema";
import { listProjectsEnsuringOne } from "@/server/features/projects/services/projects";
import { safeHostname } from "@/shared/safe-url";

export type ProjectAuditHealth = {
  id: string;
  status: "running" | "completed" | "failed";
  pagesCrawled: number;
  criticalCount: number;
  warningCount: number;
  healthScore: number | null;
  startedAt: string;
};

export type ProjectOverviewItem = {
  id: string;
  name: string;
  brandName: string | null;
  domain: string | null;
  locationCode: number;
  languageCode: string;
  createdAt: string;
  gscConnected: boolean;
  ga4Connected: boolean;
  trackedKeywordsCount: number;
  savedKeywordsCount: number;
  aiPromptsCount: number;
  audit: ProjectAuditHealth | null;
};

function computeHealthScore(
  pagesCrawled: number,
  criticalCount: number,
  warningCount: number,
): number {
  if (pagesCrawled <= 0) return 100;
  const penalty = ((criticalCount * 4 + warningCount) / pagesCrawled) * 10;
  return Math.max(0, Math.min(100, Math.round(100 - penalty)));
}

export async function listProjectsOverview(
  organizationId: string,
): Promise<ProjectOverviewItem[]> {
  const projectList = await listProjectsEnsuringOne(organizationId);
  if (projectList.length === 0) return [];

  const projectIds = projectList.map((p) => p.id);

  const [
    auditRows,
    rankCounts,
    savedCounts,
    aiPromptCounts,
    gscRows,
    ga4Rows,
  ] = await Promise.all([
    db
      .select({
        id: audits.id,
        projectId: audits.projectId,
        startUrl: audits.startUrl,
        status: audits.status,
        pagesCrawled: audits.pagesCrawled,
        startedAt: audits.startedAt,
      })
      .from(audits)
      .where(inArray(audits.projectId, projectIds))
      .orderBy(desc(audits.startedAt)),
    db
      .select({
        projectId: rankTrackingConfigs.projectId,
        value: count(),
      })
      .from(rankTrackingKeywords)
      .innerJoin(
        rankTrackingConfigs,
        eq(rankTrackingKeywords.configId, rankTrackingConfigs.id),
      )
      .where(
        and(
          inArray(rankTrackingConfigs.projectId, projectIds),
          eq(rankTrackingConfigs.isActive, true),
        ),
      )
      .groupBy(rankTrackingConfigs.projectId),
    db
      .select({
        projectId: savedKeywords.projectId,
        value: count(),
      })
      .from(savedKeywords)
      .where(inArray(savedKeywords.projectId, projectIds))
      .groupBy(savedKeywords.projectId),
    db
      .select({
        projectId: aiTrackers.projectId,
        value: count(),
      })
      .from(aiPrompts)
      .innerJoin(aiTrackers, eq(aiPrompts.trackerId, aiTrackers.id))
      .where(
        and(
          inArray(aiTrackers.projectId, projectIds),
          eq(aiPrompts.archived, false),
        ),
      )
      .groupBy(aiTrackers.projectId),
    db
      .select({ projectId: gscConnections.projectId })
      .from(gscConnections)
      .where(inArray(gscConnections.projectId, projectIds)),
    db
      .select({ projectId: ga4Connections.projectId })
      .from(ga4Connections)
      .where(inArray(ga4Connections.projectId, projectIds)),
  ]);

  const latestAuditByProject = new Map<
    string,
    (typeof auditRows)[number]
  >();
  const domainByProject = new Map(
    projectList.map((p) => [
      p.id,
      p.domain ? safeHostname(`https://${p.domain}`) : null,
    ]),
  );

  for (const row of auditRows) {
    if (latestAuditByProject.has(row.projectId)) continue;
    const expectedHost = domainByProject.get(row.projectId);
    if (expectedHost && safeHostname(row.startUrl) !== expectedHost) continue;
    latestAuditByProject.set(row.projectId, row);
  }

  const completedAuditIds = [...latestAuditByProject.values()]
    .filter((a) => a.status === "completed")
    .map((a) => a.id);

  const issueCountsByAudit = new Map<
    string,
    { critical: number; warning: number }
  >();

  if (completedAuditIds.length > 0) {
    const issueRows = await db
      .select({
        auditId: auditIssues.auditId,
        severity: auditIssues.severity,
        value: count(),
      })
      .from(auditIssues)
      .where(inArray(auditIssues.auditId, completedAuditIds))
      .groupBy(auditIssues.auditId, auditIssues.severity);

    for (const row of issueRows) {
      const current = issueCountsByAudit.get(row.auditId) ?? {
        critical: 0,
        warning: 0,
      };
      if (row.severity === "critical") current.critical += row.value;
      if (row.severity === "warning") current.warning += row.value;
      issueCountsByAudit.set(row.auditId, current);
    }
  }

  const rankMap = new Map(rankCounts.map((r) => [r.projectId, r.value]));
  const savedMap = new Map(savedCounts.map((r) => [r.projectId, r.value]));
  const aiMap = new Map(aiPromptCounts.map((r) => [r.projectId, r.value]));
  const gscSet = new Set(gscRows.map((r) => r.projectId));
  const ga4Set = new Set(ga4Rows.map((r) => r.projectId));

  return projectList.map((project) => {
    const latestAudit = latestAuditByProject.get(project.id);
    let audit: ProjectAuditHealth | null = null;
    if (latestAudit) {
      const counts = issueCountsByAudit.get(latestAudit.id) ?? {
        critical: 0,
        warning: 0,
      };
      audit = {
        id: latestAudit.id,
        status: latestAudit.status,
        pagesCrawled: latestAudit.pagesCrawled,
        criticalCount: counts.critical,
        warningCount: counts.warning,
        healthScore:
          latestAudit.status === "completed"
            ? computeHealthScore(
                latestAudit.pagesCrawled,
                counts.critical,
                counts.warning,
              )
            : null,
        startedAt: latestAudit.startedAt,
      };
    }

    return {
      ...project,
      gscConnected: gscSet.has(project.id),
      ga4Connected: ga4Set.has(project.id),
      trackedKeywordsCount: rankMap.get(project.id) ?? 0,
      savedKeywordsCount: savedMap.get(project.id) ?? 0,
      aiPromptsCount: aiMap.get(project.id) ?? 0,
      audit,
    };
  });
}
