import { z } from "zod";
import { CompetitorGapService } from "@/server/features/gap/services/CompetitorGapService";
import {
  assertLabsLocationCode,
  assertLanguageForLocation,
} from "@/server/lib/market";
import { buildProjectMeta } from "@/server/mcp/context";
import { mcpResponse } from "@/server/mcp/formatters";
import { optionalMetaOutputSchema } from "@/server/mcp/output-schemas";
import { withMcpProjectAuth } from "@/server/mcp/project-auth";
import {
  languageCodeSchema,
  locationCodeSchema,
  projectIdSchema,
} from "@/server/mcp/schemas";
import { formatMcpTable } from "@/server/mcp/table";
import { resolveLabsMarket } from "@/shared/keyword-locations";
import { keywordGapModeSchema } from "@/types/schemas/gap";

const keywordGapSchema = {
  projectId: projectIdSchema,
  targetDomain: z
    .string()
    .min(1)
    .max(255)
    .describe("Your domain (e.g. 'example.com')."),
  competitors: z
    .array(z.string().min(1).max(255))
    .min(1)
    .max(3)
    .describe("1 to 3 competitor domains to compare against."),
  mode: keywordGapModeSchema
    .optional()
    .default("missing")
    .describe(
      "Gap filter: 'missing' (competitors rank, you don't), 'weak' (competitors outrank you), 'shared', or 'all'.",
    ),
  limit: z.number().int().min(10).max(200).optional().default(50),
  locationCode: locationCodeSchema.optional(),
  languageCode: languageCodeSchema.optional(),
} as const;

type KeywordGapArgs = z.infer<z.ZodObject<typeof keywordGapSchema>>;

export const getKeywordGapTool = {
  name: "get_keyword_gap",
  config: {
    title: "Get keyword gap",
    description:
      "Compares your domain against 1-3 competitors to find missing, weak, or shared organic keywords ranked by opportunity score. Cached for 24 hours.",
    inputSchema: keywordGapSchema,
    outputSchema: z
      .object({
        targetDomain: z.string(),
        competitors: z.array(z.string()),
        mode: keywordGapModeSchema,
        cached: z.boolean(),
        summary: z
          .object({
            total: z.number(),
            missing: z.number(),
            weak: z.number(),
            shared: z.number(),
          })
          .passthrough(),
        rows: z.array(z.record(z.string(), z.unknown())),
        ...optionalMetaOutputSchema,
      })
      .passthrough(),
    annotations: {
      readOnlyHint: false,
      openWorldHint: true,
      destructiveHint: false,
    },
  },
  handler: withMcpProjectAuth(async (args: KeywordGapArgs, context) => {
    const { locationCode, languageCode } = resolveLabsMarket(
      args,
      context.project,
    );
    assertLabsLocationCode(locationCode);
    assertLanguageForLocation(locationCode, languageCode);

    const result = await CompetitorGapService.getKeywordGap(
      {
        organizationId: context.billing.organizationId,
        targetDomain: args.targetDomain,
        competitors: args.competitors,
        locationCode,
        languageCode,
        mode: args.mode,
        limit: args.limit,
      },
      context.billing,
    );

    const table = formatMcpTable(result.rows.slice(0, 30), [
      { header: "Keyword", value: (r) => r.keyword },
      { header: "Status", value: (r) => r.status },
      { header: "Vol", value: (r) => r.searchVolume ?? "-" },
      { header: "KD", value: (r) => r.keywordDifficulty ?? "-" },
      { header: "You", value: (r) => r.targetPosition ?? "-" },
      { header: "Best Comp", value: (r) => r.bestCompetitorPosition ?? "-" },
      { header: "Score", value: (r) => r.opportunityScore },
    ]);

    const text = [
      `Keyword Gap for ${result.targetDomain} vs ${result.competitors.join(", ")} (mode: ${result.mode}${result.cached ? ", cached" : ""})`,
      `Summary: ${result.summary.missing} missing, ${result.summary.weak} weak, ${result.summary.shared} shared (${result.summary.total} total)`,
      "",
      table,
    ].join("\n");

    return mcpResponse({
      text,
      meta: buildProjectMeta(context, args.projectId, `/p/${args.projectId}/gap`),
      structuredContent: result,
    });
  }),
};

const backlinkGapSchema = {
  projectId: projectIdSchema,
  targetDomain: z
    .string()
    .min(1)
    .max(255)
    .describe("Your domain to exclude from results."),
  competitors: z
    .array(z.string().min(1).max(255))
    .min(1)
    .max(3)
    .describe("1 to 3 competitor domains to find referring domain gaps from."),
  limit: z.number().int().min(10).max(200).optional().default(50),
} as const;

type BacklinkGapArgs = z.infer<z.ZodObject<typeof backlinkGapSchema>>;

export const getBacklinkGapTool = {
  name: "get_backlink_gap",
  config: {
    title: "Get backlink gap",
    description:
      "Finds referring domains that link to 1-3 competitors but not to your domain, sorted by how many competitors they link to and domain rank. Cached for 24 hours.",
    inputSchema: backlinkGapSchema,
    outputSchema: z
      .object({
        targetDomain: z.string(),
        competitors: z.array(z.string()),
        cached: z.boolean(),
        totalCount: z.number().nullable(),
        rows: z.array(z.record(z.string(), z.unknown())),
        ...optionalMetaOutputSchema,
      })
      .passthrough(),
    annotations: {
      readOnlyHint: false,
      openWorldHint: true,
      destructiveHint: false,
    },
  },
  handler: withMcpProjectAuth(async (args: BacklinkGapArgs, context) => {
    const result = await CompetitorGapService.getBacklinkGap(
      {
        organizationId: context.billing.organizationId,
        targetDomain: args.targetDomain,
        competitors: args.competitors,
        limit: args.limit,
      },
      context.billing,
    );

    const table = formatMcpTable(result.rows.slice(0, 30), [
      { header: "Referring Domain", value: (r) => r.domain },
      { header: "Rank", value: (r) => r.rank ?? "-" },
      { header: "Comps", value: (r) => r.competitorCount },
      { header: "Total Links", value: (r) => r.totalCompetitorBacklinks },
      { header: "Dofollow", value: (r) => (r.dofollow ? "yes" : "no") },
    ]);

    const text = [
      `Backlink Gap for ${result.targetDomain} vs ${result.competitors.join(", ")}${result.cached ? " (cached)" : ""}`,
      `Found ${result.rows.length} referring domains (total reported: ${result.totalCount ?? "?"})`,
      "",
      table,
    ].join("\n");

    return mcpResponse({
      text,
      meta: buildProjectMeta(context, args.projectId, `/p/${args.projectId}/gap`),
      structuredContent: result,
    });
  }),
};
