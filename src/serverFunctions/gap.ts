import { createServerFn } from "@tanstack/react-start";
import { requireProjectContext } from "@/serverFunctions/middleware";
import { CompetitorGapService } from "@/server/features/gap/services/CompetitorGapService";
import { resolveLabsMarket } from "@/shared/keyword-locations";
import {
  backlinkGapInputSchema,
  keywordGapInputSchema,
} from "@/types/schemas/gap";

export const getKeywordGap = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(keywordGapInputSchema)
  .handler(async ({ data, context }) => {
    const market = resolveLabsMarket(data, context.project);
    return CompetitorGapService.getKeywordGap(
      {
        organizationId: context.organizationId,
        targetDomain: data.targetDomain,
        competitors: data.competitors,
        locationCode: market.locationCode,
        languageCode: market.languageCode,
        mode: data.mode,
        limit: data.limit,
      },
      context,
    );
  });

export const getBacklinkGap = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(backlinkGapInputSchema)
  .handler(async ({ data, context }) =>
    CompetitorGapService.getBacklinkGap(
      {
        organizationId: context.organizationId,
        targetDomain: data.targetDomain,
        competitors: data.competitors,
        limit: data.limit,
      },
      context,
    ),
  );
