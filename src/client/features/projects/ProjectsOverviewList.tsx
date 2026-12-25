import * as React from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Globe,
  LayoutGrid,
  Link2,
  Search,
  Settings,
  Table2,
  TrendingUp,
} from "lucide-react";
import type { ProjectOverviewItem } from "@/server/features/projects/services/projectsOverview";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/client/components/ui/table";
import { EmptyState } from "@/client/components/EmptyState";
import { DomainFavicon } from "@/client/features/ai-visibility/DomainFavicon";
import { setLastProjectId } from "@/client/lib/active-project";

type ViewMode = "cards" | "table";

function healthScoreTone(score: number) {
  if (score >= 85) return "text-success";
  if (score >= 60) return "text-warning";
  return "text-destructive";
}

function AuditCell({ project }: { project: ProjectOverviewItem }) {
  const { audit } = project;
  if (!audit) {
    return (
      <Link
        to="/p/$projectId/audit"
        params={{ projectId: project.id }}
        onClick={() => setLastProjectId(project.id)}
        className="text-xs font-medium text-primary hover:underline"
      >
        + Run audit
      </Link>
    );
  }
  if (audit.status === "running") {
    return (
      <Link
        to="/p/$projectId/audit"
        params={{ projectId: project.id }}
        search={{ auditId: audit.id }}
        onClick={() => setLastProjectId(project.id)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-info hover:underline"
      >
        <Activity className="size-3.5 animate-pulse" />
        Scanning…
      </Link>
    );
  }
  if (audit.status === "failed" || audit.healthScore === null) {
    return (
      <Link
        to="/p/$projectId/audit"
        params={{ projectId: project.id }}
        onClick={() => setLastProjectId(project.id)}
        className="text-xs font-medium text-destructive hover:underline"
      >
        Audit failed
      </Link>
    );
  }

  return (
    <Link
      to="/p/$projectId/audit"
      params={{ projectId: project.id }}
      search={{ auditId: audit.id }}
      onClick={() => setLastProjectId(project.id)}
      className="group inline-flex flex-col"
    >
      <span
        className={`text-lg font-semibold leading-tight tabular-nums group-hover:underline ${healthScoreTone(audit.healthScore)}`}
      >
        {audit.healthScore}%
      </span>
      <span className="text-xs text-muted-foreground tabular-nums">
        {audit.criticalCount} err · {audit.warningCount} warn
      </span>
    </Link>
  );
}

function GoogleStatusCell({ project }: { project: ProjectOverviewItem }) {
  if (project.gscConnected) {
    return (
      <Link
        to="/p/$projectId/search-performance"
        params={{ projectId: project.id }}
        onClick={() => setLastProjectId(project.id)}
        className="inline-flex flex-col gap-0.5 group"
      >
        <span className="inline-flex items-center gap-1 text-xs font-medium text-success group-hover:underline">
          <CheckCircle2 className="size-3.5" />
          GSC connected
        </span>
        <span className="text-xs text-muted-foreground">
          {project.ga4Connected ? "GA4 connected" : "View clicks"}
        </span>
      </Link>
    );
  }

  return (
    <Link
      to="/p/$projectId/settings/integrations"
      params={{ projectId: project.id }}
      onClick={() => setLastProjectId(project.id)}
      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
    >
      <Link2 className="size-3.5" />
      Connect GSC
    </Link>
  );
}

export function ProjectsOverviewList({
  projects,
  currentProjectId,
  onCreateProject,
}: {
  projects: ProjectOverviewItem[];
  currentProjectId: string | null;
  onCreateProject: () => void;
}) {
  const [search, setSearch] = React.useState("");
  const [viewMode, setViewMode] = React.useState<ViewMode>("cards");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        Boolean(p.domain?.toLowerCase().includes(q)),
    );
  }, [projects, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Website or project name..."
            aria-label="Filter projects"
            className="bg-card pl-9"
          />
        </div>

        <div
          className="inline-flex items-center rounded-lg border border-border bg-card p-0.5"
          role="group"
          aria-label="View mode"
        >
          <Button
            type="button"
            variant={viewMode === "cards" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setViewMode("cards")}
            className="h-7 gap-1.5 px-2.5 text-xs"
          >
            <LayoutGrid className="size-3.5" />
            Cards
          </Button>
          <Button
            type="button"
            variant={viewMode === "table" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setViewMode("table")}
            className="h-7 gap-1.5 px-2.5 text-xs"
          >
            <Table2 className="size-3.5" />
            Table
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          variant="card"
          icon={Globe}
          title={search ? "No matching projects" : "No projects yet"}
          description={
            search
              ? "Try a different project name or domain."
              : "Create your first project to track rankings, site health, and AI visibility."
          }
          action={
            search ? (
              <Button variant="outline" onClick={() => setSearch("")}>
                Clear filter
              </Button>
            ) : (
              <Button onClick={onCreateProject}>New project</Button>
            )
          }
        />
      ) : viewMode === "cards" ? (
        <div className="space-y-3">
          {filtered.map((project) => {
            const isCurrent = project.id === currentProjectId;
            return (
              <div
                key={project.id}
                className="rounded-xl border border-border bg-card transition-colors hover:border-foreground/20"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {project.domain ? (
                      <DomainFavicon domain={project.domain} />
                    ) : (
                      <Globe className="size-4 shrink-0 text-muted-foreground" />
                    )}
                    <Link
                      to="/p/$projectId"
                      params={{ projectId: project.id }}
                      onClick={() => setLastProjectId(project.id)}
                      className="truncate text-base font-semibold text-primary hover:underline"
                    >
                      {project.name}
                    </Link>
                    {project.domain ? (
                      <span className="truncate text-sm text-muted-foreground">
                        {project.domain}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        No domain set
                      </span>
                    )}
                    {isCurrent ? (
                      <Badge variant="secondary" size="sm">
                        Current
                      </Badge>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      nativeButton={false}
                      render={
                        <Link
                          to="/p/$projectId"
                          params={{ projectId: project.id }}
                          onClick={() => setLastProjectId(project.id)}
                        />
                      }
                    >
                      <ExternalLink className="size-3.5" />
                      Dashboard
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Settings for ${project.name}`}
                      nativeButton={false}
                      render={
                        <Link
                          to="/p/$projectId/settings"
                          params={{ projectId: project.id }}
                          onClick={() => setLastProjectId(project.id)}
                        />
                      }
                    >
                      <Settings className="size-4" />
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 px-4 py-3.5 sm:grid-cols-3 lg:grid-cols-5">
                  <div className="flex flex-col gap-1">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                      <ClipboardCheck className="size-3.5" />
                      Site Health
                    </span>
                    <AuditCell project={project} />
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                      <TrendingUp className="size-3.5" />
                      Tracked Keywords
                    </span>
                    <Link
                      to="/p/$projectId/rank-tracking"
                      params={{ projectId: project.id }}
                      onClick={() => setLastProjectId(project.id)}
                      className="text-lg font-semibold leading-tight text-foreground tabular-nums hover:text-primary hover:underline"
                    >
                      {project.trackedKeywordsCount}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      Rank tracking
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                      <Search className="size-3.5" />
                      Saved Keywords
                    </span>
                    <Link
                      to="/p/$projectId/saved"
                      params={{ projectId: project.id }}
                      onClick={() => setLastProjectId(project.id)}
                      className="text-lg font-semibold leading-tight text-foreground tabular-nums hover:text-primary hover:underline"
                    >
                      {project.savedKeywordsCount}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      Keyword list
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                      <Bot className="size-3.5" />
                      AI Visibility
                    </span>
                    <Link
                      to="/p/$projectId/ai-visibility"
                      params={{ projectId: project.id }}
                      onClick={() => setLastProjectId(project.id)}
                      className="text-lg font-semibold leading-tight text-foreground tabular-nums hover:text-primary hover:underline"
                    >
                      {project.aiPromptsCount}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      Active prompts
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                      <Globe className="size-3.5" />
                      Google Data
                    </span>
                    <GoogleStatusCell project={project} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project</TableHead>
                <TableHead>Site Health</TableHead>
                <TableHead className="text-right">Tracked KW</TableHead>
                <TableHead className="text-right">Saved KW</TableHead>
                <TableHead className="text-right">AI Prompts</TableHead>
                <TableHead>Google</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((project) => (
                <TableRow key={project.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {project.domain ? (
                        <DomainFavicon domain={project.domain} />
                      ) : (
                        <Globe className="size-4 shrink-0 text-muted-foreground" />
                      )}
                      <div className="min-w-0">
                        <Link
                          to="/p/$projectId"
                          params={{ projectId: project.id }}
                          onClick={() => setLastProjectId(project.id)}
                          className="block truncate font-medium text-primary hover:underline"
                        >
                          {project.name}
                        </Link>
                        <span className="block truncate text-xs text-muted-foreground">
                          {project.domain ?? "No domain set"}
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <AuditCell project={project} />
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    <Link
                      to="/p/$projectId/rank-tracking"
                      params={{ projectId: project.id }}
                      onClick={() => setLastProjectId(project.id)}
                      className="hover:text-primary hover:underline"
                    >
                      {project.trackedKeywordsCount}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    <Link
                      to="/p/$projectId/saved"
                      params={{ projectId: project.id }}
                      onClick={() => setLastProjectId(project.id)}
                      className="hover:text-primary hover:underline"
                    >
                      {project.savedKeywordsCount}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    <Link
                      to="/p/$projectId/ai-visibility"
                      params={{ projectId: project.id }}
                      onClick={() => setLastProjectId(project.id)}
                      className="hover:text-primary hover:underline"
                    >
                      {project.aiPromptsCount}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <GoogleStatusCell project={project} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Settings for ${project.name}`}
                      nativeButton={false}
                      render={
                        <Link
                          to="/p/$projectId/settings"
                          params={{ projectId: project.id }}
                          onClick={() => setLastProjectId(project.id)}
                        />
                      }
                    >
                      <Settings className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
