import { createFileRoute } from "@tanstack/react-router";
import { CompetitorGapPage } from "@/client/features/gap/CompetitorGapPage";
import { pageHead } from "@/client/lib/pageHead";

export const Route = createFileRoute("/_app/p/$projectId/gap")({
  head: () => pageHead("Competitor Gap"),
  component: GapRouteComponent,
});

function GapRouteComponent() {
  const { projectId } = Route.useParams();
  return <CompetitorGapPage projectId={projectId} />;
}
