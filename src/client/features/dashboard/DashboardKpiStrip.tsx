import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Globe,
  Link2,
  Search,
  TrendingUp,
} from "lucide-react";
import { projectsOverviewQueryOptions } from "@/client/features/projects/projectQueries";
import { Skeleton } from "@/client/components/ui/skeleton";

function healthTone(score: number) {
  if (score >= 85) return "text-success";
  if (score >= 60) return "text-warning";
  return "text-destructive";
}

export function DashboardKpiStrip({ projectId }: { projectId: string }) {
  const overviewQuery = useQuery(projectsOverviewQueryOptions());
  const project = overviewQuery.data?.find((item) => item.id === projectId);

  if (overviewQuery.isPending) {
    return (
      <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="space-y-2 p-4">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-3 w-20" />
          </div>
        ))}
      </div>
    );
  }

  if (!project) return null;

  const { audit } = project;

  return (
    <section
      aria-label="Project key metrics"
      className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0"
    >
      <div className="flex flex-col justify-between gap-1.5 p-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <ClipboardCheck className="size-3.5" />
          Site Health
        </span>
        {!audit ? (
          <Link
            to="/p/$projectId/audit"
            params={{ projectId }}
            className="text-sm font-medium text-primary hover:underline"
          >
            + Run first audit
          </Link>
        ) : audit.status === "running" ? (
          <Link
            to="/p/$projectId/audit"
            params={{ projectId }}
            search={{ auditId: audit.id }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-info hover:underline"
          >
            <Activity className="size-4 animate-pulse" />
            Scanning…
          </Link>
        ) : audit.healthScore !== null ? (
          <>
            <Link
              to="/p/$projectId/audit"
              params={{ projectId }}
              search={{ auditId: audit.id }}
              className={`text-2xl font-semibold leading-none tabular-nums hover:underline ${healthTone(audit.healthScore)}`}
            >
              {audit.healthScore}%
            </Link>
            <span className="text-xs text-muted-foreground tabular-nums">
              {audit.criticalCount} errors · {audit.warningCount} warnings
            </span>
          </>
        ) : (
          <Link
            to="/p/$projectId/audit"
            params={{ projectId }}
            className="text-sm font-medium text-destructive hover:underline"
          >
            Audit failed
          </Link>
        )}
      </div>

      <div className="flex flex-col justify-between gap-1.5 p-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <TrendingUp className="size-3.5" />
          Tracked Keywords
        </span>
        <Link
          to="/p/$projectId/rank-tracking"
          params={{ projectId }}
          className="text-2xl font-semibold leading-none text-foreground tabular-nums hover:text-primary hover:underline"
        >
          {project.trackedKeywordsCount}
        </Link>
        <span className="text-xs text-muted-foreground">
          Rank tracking monitor
        </span>
      </div>

      <div className="flex flex-col justify-between gap-1.5 p-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Search className="size-3.5" />
          Saved Keywords
        </span>
        <Link
          to="/p/$projectId/saved"
          params={{ projectId }}
          className="text-2xl font-semibold leading-none text-foreground tabular-nums hover:text-primary hover:underline"
        >
          {project.savedKeywordsCount}
        </Link>
        <span className="text-xs text-muted-foreground">
          Target keyword list
        </span>
      </div>

      <div className="flex flex-col justify-between gap-1.5 p-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Bot className="size-3.5" />
          AI Visibility
        </span>
        <Link
          to="/p/$projectId/ai-visibility"
          params={{ projectId }}
          className="text-2xl font-semibold leading-none text-foreground tabular-nums hover:text-primary hover:underline"
        >
          {project.aiPromptsCount}
        </Link>
        <span className="text-xs text-muted-foreground">
          Active tracked prompts
        </span>
      </div>

      <div className="flex flex-col justify-between gap-1.5 p-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Globe className="size-3.5" />
          Google Integrations
        </span>
        {project.gscConnected ? (
          <>
            <Link
              to="/p/$projectId/search-performance"
              params={{ projectId }}
              className="inline-flex items-center gap-1.5 text-base font-semibold leading-none text-success hover:underline"
            >
              <CheckCircle2 className="size-4" />
              GSC Active
            </Link>
            <span className="text-xs text-muted-foreground">
              {project.ga4Connected ? "GA4 connected" : "Search Console ready"}
            </span>
          </>
        ) : (
          <>
            <Link
              to="/p/$projectId/settings/integrations"
              params={{ projectId }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              <Link2 className="size-4" />
              Connect Google
            </Link>
            <span className="text-xs text-muted-foreground">
              Sync clicks & traffic
            </span>
          </>
        )}
      </div>
    </section>
  );
}
