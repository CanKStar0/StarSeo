import type { BillingCustomerContext } from "@/server/billing/subscription";
import {
  createDataforseoClient,
  type BacklinkIntersectionItem,
  type DomainIntersectionItem,
} from "@/server/lib/dataforseo";
import { buildCacheKey, getCached, setCached } from "@/server/lib/r2-cache";
import { normalizeDomain } from "@/types/schemas/domain";
import type {
  BacklinkGapResult,
  BacklinkGapRow,
  KeywordGapMode,
  KeywordGapResult,
  KeywordGapRow,
} from "@/types/schemas/gap";

const GAP_CACHE_TTL_SECONDS = 24 * 60 * 60; // 24h

function sanitizeCompetitors(target: string, competitors: string[]): string[] {
  const seen = new Set<string>([target]);
  const result: string[] = [];
  for (const raw of competitors) {
    const clean = normalizeDomain(raw);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
    if (result.length >= 3) break;
  }
  return result;
}

function classifyKeywordStatus(
  targetPos: number | null,
  bestCompetitorPos: number | null,
): "missing" | "weak" | "shared" {
  if (targetPos === null) return "missing";
  if (bestCompetitorPos !== null && targetPos > bestCompetitorPos) return "weak";
  return "shared";
}

function computeOpportunityScore(
  searchVolume: number | null,
  keywordDifficulty: number | null,
): number {
  const volume = searchVolume ?? 0;
  if (volume <= 0) return 0;
  const kd = Math.max(keywordDifficulty ?? 10, 1);
  return Math.round(volume / kd);
}

function mergeKeywordItems(
  competitor: string,
  items: DomainIntersectionItem[],
  map: Map<string, KeywordGapRow>,
) {
  for (const item of items) {
    const keyword = item.keyword_data?.keyword?.trim().toLowerCase();
    if (!keyword) continue;

    const searchVolume = item.keyword_data?.keyword_info?.search_volume ?? null;
    const cpc = item.keyword_data?.keyword_info?.cpc ?? null;
    const keywordDifficulty =
      item.keyword_data?.keyword_properties?.keyword_difficulty ?? null;
    const intent = item.keyword_data?.search_intent_info?.main_intent ?? null;
    const compPos = item.first_domain_serp_element?.rank_absolute ?? null;
    const targetPos = item.second_domain_serp_element?.rank_absolute ?? null;
    const targetUrl = item.second_domain_serp_element?.url ?? null;

    const existing = map.get(keyword);
    if (existing) {
      if (existing.competitorPositions[competitor] === undefined) {
        existing.competitorPositions[competitor] = compPos;
        if (compPos !== null) existing.competitorCount += 1;
      } else if (
        compPos !== null &&
        (existing.competitorPositions[competitor] === null ||
          compPos < (existing.competitorPositions[competitor] as number))
      ) {
        existing.competitorPositions[competitor] = compPos;
      }
      if (existing.targetPosition === null && targetPos !== null) {
        existing.targetPosition = targetPos;
        existing.targetUrl = targetUrl;
      }
      if (
        compPos !== null &&
        (existing.bestCompetitorPosition === null ||
          compPos < existing.bestCompetitorPosition)
      ) {
        existing.bestCompetitorPosition = compPos;
      }
      existing.status = classifyKeywordStatus(
        existing.targetPosition,
        existing.bestCompetitorPosition,
      );
      continue;
    }

    map.set(keyword, {
      keyword,
      status: classifyKeywordStatus(targetPos, compPos),
      searchVolume,
      keywordDifficulty,
      cpc,
      intent,
      targetPosition: targetPos,
      targetUrl,
      bestCompetitorPosition: compPos,
      competitorPositions: { [competitor]: compPos },
      competitorCount: compPos !== null ? 1 : 0,
      opportunityScore: computeOpportunityScore(
        searchVolume,
        keywordDifficulty,
      ),
    });
  }
}

function mapBacklinkIntersectionRows(
  items: BacklinkIntersectionItem[],
  competitors: string[],
): BacklinkGapRow[] {
  const rows: BacklinkGapRow[] = [];
  for (const item of items) {
    const intersection = item.domain_intersection;
    if (!intersection) continue;

    let domain: string | null = null;
    let maxRank: number | null = null;
    let maxSpam: number | null = null;
    let totalBacklinks = 0;
    let anyDofollow: boolean | null = null;
    let competitorCount = 0;
    const competitorLinks: Record<
      string,
      { backlinks: number; dofollow: boolean | null }
    > = {};

    for (let i = 0; i < competitors.length; i += 1) {
      const comp = competitors[i];
      const entry = intersection[String(i + 1)];
      if (!entry) continue;
      if (!domain && entry.target) domain = entry.target;
      const links = entry.backlinks ?? 0;
      if (links > 0) competitorCount += 1;
      totalBacklinks += links;
      competitorLinks[comp] = {
        backlinks: links,
        dofollow: entry.dofollow ?? null,
      };
      if (entry.rank != null && (maxRank === null || entry.rank > maxRank)) {
        maxRank = entry.rank;
      }
      if (
        entry.backlinks_spam_score != null &&
        (maxSpam === null || entry.backlinks_spam_score > maxSpam)
      ) {
        maxSpam = entry.backlinks_spam_score;
      }
      if (entry.dofollow === true) anyDofollow = true;
      else if (entry.dofollow === false && anyDofollow === null) {
        anyDofollow = false;
      }
    }

    if (!domain) continue;
    rows.push({
      domain,
      rank: maxRank,
      competitorCount: item.summary?.intersections_count ?? competitorCount,
      competitorLinks,
      totalCompetitorBacklinks: totalBacklinks,
      spamScore: maxSpam,
      dofollow: anyDofollow,
    });
  }

  return rows.sort((a, b) => {
    if (b.competitorCount !== a.competitorCount) {
      return b.competitorCount - a.competitorCount;
    }
    return (b.rank ?? 0) - (a.rank ?? 0);
  });
}

export const CompetitorGapService = {
  async getKeywordGap(
    input: {
      organizationId: string;
      targetDomain: string;
      competitors: string[];
      locationCode: number;
      languageCode: string;
      mode: KeywordGapMode;
      limit: number;
    },
    billing: BillingCustomerContext,
  ): Promise<KeywordGapResult> {
    const targetDomain = normalizeDomain(input.targetDomain);
    const competitors = sanitizeCompetitors(targetDomain, input.competitors);
    if (competitors.length === 0) {
      return {
        targetDomain,
        competitors: [],
        locationCode: input.locationCode,
        languageCode: input.languageCode,
        mode: input.mode,
        cached: true,
        summary: { total: 0, missing: 0, weak: 0, shared: 0 },
        rows: [],
      };
    }

    const cacheKey = await buildCacheKey("gap:keywords", {
      organizationId: input.organizationId,
      targetDomain,
      competitors: [...competitors].sort(),
      locationCode: input.locationCode,
      languageCode: input.languageCode,
      mode: input.mode,
      limit: input.limit,
    });

    const cached = await getCached(cacheKey);
    if (cached && typeof cached === "object" && "rows" in cached) {
      return { ...(cached as KeywordGapResult), cached: true };
    }

    const client = createDataforseoClient(billing);
    const merged = new Map<string, KeywordGapRow>();
    const needMissing = input.mode === "all" || input.mode === "missing";
    const needShared =
      input.mode === "all" || input.mode === "weak" || input.mode === "shared";

    const jobs: Promise<void>[] = [];
    for (const competitor of competitors) {
      if (needMissing) {
        jobs.push(
          client.domain
            .domainIntersection({
              target1: competitor,
              target2: targetDomain,
              locationCode: input.locationCode,
              languageCode: input.languageCode,
              intersections: false,
              limit: input.limit,
            })
            .then((items) => mergeKeywordItems(competitor, items, merged)),
        );
      }
      if (needShared) {
        jobs.push(
          client.domain
            .domainIntersection({
              target1: competitor,
              target2: targetDomain,
              locationCode: input.locationCode,
              languageCode: input.languageCode,
              intersections: true,
              limit: input.limit,
            })
            .then((items) => mergeKeywordItems(competitor, items, merged)),
        );
      }
    }

    await Promise.all(jobs);

    const allRows = [...merged.values()];
    const summary = {
      total: allRows.length,
      missing: allRows.filter((r) => r.status === "missing").length,
      weak: allRows.filter((r) => r.status === "weak").length,
      shared: allRows.filter((r) => r.status === "shared").length,
    };

    const filteredRows =
      input.mode === "all"
        ? allRows
        : allRows.filter((r) => r.status === input.mode);

    filteredRows.sort((a, b) => {
      if (b.competitorCount !== a.competitorCount) {
        return b.competitorCount - a.competitorCount;
      }
      return b.opportunityScore - a.opportunityScore;
    });

    const result: KeywordGapResult = {
      targetDomain,
      competitors,
      locationCode: input.locationCode,
      languageCode: input.languageCode,
      mode: input.mode,
      cached: false,
      summary,
      rows: filteredRows,
    };

    await setCached(cacheKey, result, GAP_CACHE_TTL_SECONDS).catch((error) => {
      console.error("gap.keywords.cache-write failed:", error);
    });

    return result;
  },

  async getBacklinkGap(
    input: {
      organizationId: string;
      targetDomain: string;
      competitors: string[];
      limit: number;
    },
    billing: BillingCustomerContext,
  ): Promise<BacklinkGapResult> {
    const targetDomain = normalizeDomain(input.targetDomain);
    const competitors = sanitizeCompetitors(targetDomain, input.competitors);
    if (competitors.length === 0) {
      return {
        targetDomain,
        competitors: [],
        cached: true,
        totalCount: 0,
        rows: [],
      };
    }

    const cacheKey = await buildCacheKey("gap:backlinks", {
      organizationId: input.organizationId,
      targetDomain,
      competitors: [...competitors].sort(),
      limit: input.limit,
    });

    const cached = await getCached(cacheKey);
    if (cached && typeof cached === "object" && "rows" in cached) {
      return { ...(cached as BacklinkGapResult), cached: true };
    }

    const targets: Record<string, string> = {};
    for (let i = 0; i < competitors.length; i += 1) {
      targets[String(i + 1)] = competitors[i];
    }

    const client = createDataforseoClient(billing);
    const response = await client.backlinks.domainIntersection({
      targets,
      excludeTargets: [targetDomain],
      limit: input.limit,
    });

    const rows = mapBacklinkIntersectionRows(response.items, competitors);
    const result: BacklinkGapResult = {
      targetDomain,
      competitors,
      cached: false,
      totalCount: response.totalCount,
      rows,
    };

    await setCached(cacheKey, result, GAP_CACHE_TTL_SECONDS).catch((error) => {
      console.error("gap.backlinks.cache-write failed:", error);
    });

    return result;
  },
};
