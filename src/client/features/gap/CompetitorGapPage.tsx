import * as React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { GitCompareArrows, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/client/components/PageHeader";
import { Button } from "@/client/components/ui/button";
import { Card, CardContent } from "@/client/components/ui/card";
import { Input } from "@/client/components/ui/input";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/client/components/ui/tabs";
import { projectsQueryOptions } from "@/client/features/projects/projectQueries";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { getBacklinkGap, getKeywordGap } from "@/serverFunctions/gap";
import type {
  BacklinkGapResult,
  KeywordGapMode,
  KeywordGapResult,
} from "@/types/schemas/gap";
import { KeywordGapTab } from "./KeywordGapTab";
import { BacklinkGapTab } from "./BacklinkGapTab";

function parseCompetitors(raw: string): string[] {
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);
}

export function CompetitorGapPage({ projectId }: { projectId: string }) {
  const projectsQuery = useQuery(projectsQueryOptions());
  const project = projectsQuery.data?.find((p) => p.id === projectId);

  const [targetDomain, setTargetDomain] = React.useState("");
  const [competitorsInput, setCompetitorsInput] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<"keywords" | "backlinks">(
    "keywords",
  );
  const [mode, setMode] = React.useState<KeywordGapMode>("missing");
  const [keywordResult, setKeywordResult] =
    React.useState<KeywordGapResult | null>(null);
  const [backlinkResult, setBacklinkResult] =
    React.useState<BacklinkGapResult | null>(null);

  React.useEffect(() => {
    if (!targetDomain && project?.domain) {
      setTargetDomain(project.domain);
    }
  }, [project?.domain, targetDomain]);

  const keywordMutation = useMutation({
    mutationFn: (vars: {
      targetDomain: string;
      competitors: string[];
      mode: KeywordGapMode;
    }) =>
      getKeywordGap({
        data: {
          projectId,
          targetDomain: vars.targetDomain,
          competitors: vars.competitors,
          mode: vars.mode,
          limit: 100,
        },
      }),
    onSuccess: (data) => setKeywordResult(data),
    onError: (err) => toast.error(getStandardErrorMessage(err)),
  });

  const backlinkMutation = useMutation({
    mutationFn: (vars: { targetDomain: string; competitors: string[] }) =>
      getBacklinkGap({
        data: {
          projectId,
          targetDomain: vars.targetDomain,
          competitors: vars.competitors,
          limit: 100,
        },
      }),
    onSuccess: (data) => setBacklinkResult(data),
    onError: (err) => toast.error(getStandardErrorMessage(err)),
  });

  const handleCompare = (e?: React.FormEvent) => {
    e?.preventDefault();
    const competitors = parseCompetitors(competitorsInput);
    if (!targetDomain.trim()) {
      toast.error("Enter your domain");
      return;
    }
    if (competitors.length === 0) {
      toast.error("Enter 1–3 competitor domains separated by commas");
      return;
    }
    if (activeTab === "keywords") {
      keywordMutation.mutate({ targetDomain, competitors, mode });
    } else {
      backlinkMutation.mutate({ targetDomain, competitors });
    }
  };

  const handleModeChange = (nextMode: KeywordGapMode) => {
    setMode(nextMode);
    const competitors = parseCompetitors(competitorsInput);
    if (targetDomain.trim() && competitors.length > 0 && keywordResult) {
      keywordMutation.mutate({
        targetDomain,
        competitors,
        mode: nextMode,
      });
    }
  };

  const isRunning = keywordMutation.isPending || backlinkMutation.isPending;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Competitor Gap"
        description="Compare your domain against up to 3 competitors to uncover missing keywords and backlink opportunities."
      />

      <Card>
        <CardContent className="pt-6">
          <form
            onSubmit={handleCompare}
            className="grid gap-3 md:grid-cols-[1fr_2fr_auto]"
          >
            <div className="space-y-1">
              <label
                htmlFor="gap-target"
                className="text-xs font-medium text-muted-foreground"
              >
                Your domain
              </label>
              <Input
                id="gap-target"
                value={targetDomain}
                onChange={(e) => setTargetDomain(e.target.value)}
                placeholder="example.com"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="gap-competitors"
                className="text-xs font-medium text-muted-foreground"
              >
                Competitors (1–3, comma separated)
              </label>
              <Input
                id="gap-competitors"
                value={competitorsInput}
                onChange={(e) => setCompetitorsInput(e.target.value)}
                placeholder="competitor1.com, competitor2.com"
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={isRunning} className="w-full md:w-auto">
                {isRunning ? (
                  <Loader2 className="animate-spin" data-icon="inline-start" />
                ) : (
                  <Search data-icon="inline-start" />
                )}
                Compare
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "keywords" | "backlinks")}
      >
        <TabsList>
          <TabsTrigger value="keywords">
            <GitCompareArrows className="mr-1.5 size-4" />
            Keyword Gap
          </TabsTrigger>
          <TabsTrigger value="backlinks">Backlink Gap</TabsTrigger>
        </TabsList>
        <TabsContent value="keywords" className="mt-4">
          <KeywordGapTab
            projectId={projectId}
            result={keywordResult}
            mode={mode}
            onModeChange={handleModeChange}
            isPending={keywordMutation.isPending}
          />
        </TabsContent>
        <TabsContent value="backlinks" className="mt-4">
          <BacklinkGapTab
            result={backlinkResult}
            isPending={backlinkMutation.isPending}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
