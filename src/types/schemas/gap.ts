import { z } from "zod";
import { domainField } from "@/types/schemas/domain";

export const keywordGapModeSchema = z.enum(["missing", "weak", "shared", "all"]);
export type KeywordGapMode = z.infer<typeof keywordGapModeSchema>;

export const keywordGapInputSchema = z.object({
  projectId: z.string().min(1),
  targetDomain: domainField,
  competitors: z
    .array(domainField)
    .min(1, "Add at least one competitor domain")
    .max(3, "Compare up to 3 competitors at once"),
  locationCode: z.number().int().positive().optional(),
  languageCode: z.string().min(2).max(10).optional(),
  mode: keywordGapModeSchema.optional().default("all"),
  limit: z.number().int().min(10).max(200).optional().default(100),
});

export type KeywordGapInput = z.infer<typeof keywordGapInputSchema>;

export const backlinkGapInputSchema = z.object({
  projectId: z.string().min(1),
  targetDomain: domainField,
  competitors: z
    .array(domainField)
    .min(1, "Add at least one competitor domain")
    .max(3, "Compare up to 3 competitors at once"),
  limit: z.number().int().min(10).max(200).optional().default(100),
});

export type BacklinkGapInput = z.infer<typeof backlinkGapInputSchema>;

export type KeywordGapRow = {
  keyword: string;
  status: "missing" | "weak" | "shared";
  searchVolume: number | null;
  keywordDifficulty: number | null;
  cpc: number | null;
  intent: string | null;
  targetPosition: number | null;
  targetUrl: string | null;
  bestCompetitorPosition: number | null;
  competitorPositions: Record<string, number | null>;
  competitorCount: number;
  opportunityScore: number;
};

export type KeywordGapResult = {
  targetDomain: string;
  competitors: string[];
  locationCode: number;
  languageCode: string;
  mode: KeywordGapMode;
  cached: boolean;
  summary: {
    total: number;
    missing: number;
    weak: number;
    shared: number;
  };
  rows: KeywordGapRow[];
};

export type BacklinkGapRow = {
  domain: string;
  rank: number | null;
  competitorCount: number;
  competitorLinks: Record<string, { backlinks: number; dofollow: boolean | null }>;
  totalCompetitorBacklinks: number;
  spamScore: number | null;
  dofollow: boolean | null;
};

export type BacklinkGapResult = {
  targetDomain: string;
  competitors: string[];
  cached: boolean;
  totalCount: number | null;
  rows: BacklinkGapRow[];
};
