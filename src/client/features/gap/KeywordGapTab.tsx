import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BookmarkPlus, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import { Checkbox } from "@/client/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/client/components/ui/table";
import { useSaveKeywordsMutation } from "@/client/features/domain/mutations";
import { exportRows } from "@/client/lib/exportRows";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import type { KeywordGapMode, KeywordGapResult } from "@/types/schemas/gap";

const MODE_LABELS: Array<{ value: KeywordGapMode; label: string }> = [
  { value: "all", label: "All" },
  { value: "missing", label: "Missing" },
  { value: "weak", label: "Weak" },
  { value: "shared", label: "Shared" },
];

function statusBadgeVariant(status: "missing" | "weak" | "shared") {
  if (status === "missing") return "destructive" as const;
  if (status === "weak") return "secondary" as const;
  return "outline" as const;
}

export function KeywordGapTab({
  projectId,
  result,
  mode,
  onModeChange,
  isPending,
}: {
  projectId: string;
  result: KeywordGapResult | null;
  mode: KeywordGapMode;
  onModeChange: (mode: KeywordGapMode) => void;
  isPending: boolean;
}) {
  const queryClient = useQueryClient();
  const saveMutation = useSaveKeywordsMutation({ projectId, queryClient });
  const [selected, setSelected] = React.useState<Set<string>>(new Set());

  React.useEffect(() => {
    setSelected(new Set());
  }, [result]);

  const rows = result?.rows ?? [];

  const toggleAll = () => {
    if (selected.size === rows.length && rows.length > 0) {
      setSelected(new Set());
    } else {
      setSelected(new Set(rows.map((r) => r.keyword)));
    }
  };

  const toggleRow = (kw: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(kw)) next.delete(kw);
      else next.add(kw);
      return next;
    });
  };

  const handleSaveSelected = async () => {
    if (selected.size === 0 || !result) return;
    const chosen = rows.filter((r) => selected.has(r.keyword));
    try {
      await saveMutation.mutateAsync({
        projectId,
        keywords: chosen.map((r) => r.keyword),
        locationCode: result.locationCode,
        metrics: chosen.map((r) => ({
          keyword: r.keyword,
          searchVolume: r.searchVolume,
          cpc: r.cpc,
          keywordDifficulty: r.keywordDifficulty,
        })),
      });
      toast.success(`Saved ${chosen.length} keyword(s)`);
      setSelected(new Set());
    } catch (error) {
      toast.error(getStandardErrorMessage(error));
    }
  };

  const handleExportCsv = async () => {
    if (!result || rows.length === 0) return;
    const headers = [
      "Keyword",
      "Status",
      "Search Volume",
      "KD",
      "CPC",
      "Intent",
      result.targetDomain,
      ...result.competitors,
      "Opportunity Score",
    ];
    const dataRows = rows.map((r) => [
      r.keyword,
      r.status,
      r.searchVolume ?? "",
      r.keywordDifficulty ?? "",
      r.cpc ?? "",
      r.intent ?? "",
      r.targetPosition ?? "",
      ...result.competitors.map((c) => r.competitorPositions[c] ?? ""),
      r.opportunityScore,
    ]);
    await exportRows({
      format: "csv",
      feature: "keyword_gap",
      headers,
      rows: dataRows,
      filename: `${result.targetDomain}-keyword-gap`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {MODE_LABELS.map((item) => {
            const count = result ? result.summary[item.value === "all" ? "total" : item.value] : null;
            return (
              <Button
                key={item.value}
                size="sm"
                variant={mode === item.value ? "default" : "outline"}
                onClick={() => onModeChange(item.value)}
                disabled={isPending}
              >
                {item.label}
                {count !== null ? ` (${count})` : ""}
              </Button>
            );
          })}
          {result?.cached ? (
            <Badge variant="outline" size="sm">
              Cached 24h
            </Badge>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {selected.size > 0 ? (
            <Button
              size="sm"
              onClick={handleSaveSelected}
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending ? (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              ) : (
                <BookmarkPlus data-icon="inline-start" />
              )}
              Save ({selected.size})
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            onClick={handleExportCsv}
            disabled={!result || rows.length === 0}
          >
            <Download data-icon="inline-start" />
            Export CSV
          </Button>
        </div>
      </div>

      {isPending ? (
        <div className="flex items-center justify-center rounded-lg border border-border p-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" />
          Analyzing competitor keyword overlap...
        </div>
      ) : !result ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Enter 1–3 competitor domains above and click Compare to find missing and weak keywords.
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          No keywords matched this filter. Try switching to All or adding another competitor.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={rows.length > 0 && selected.size === rows.length}
                    onCheckedChange={toggleAll}
                    aria-label="Select all keywords"
                  />
                </TableHead>
                <TableHead>Keyword</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Volume</TableHead>
                <TableHead className="text-right">KD</TableHead>
                <TableHead className="text-right">You</TableHead>
                {result.competitors.map((comp) => (
                  <TableHead key={comp} className="text-right">
                    {comp}
                  </TableHead>
                ))}
                <TableHead className="text-right">Opportunity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.keyword}>
                  <TableCell>
                    <Checkbox
                      checked={selected.has(row.keyword)}
                      onCheckedChange={() => toggleRow(row.keyword)}
                      aria-label={`Select ${row.keyword}`}
                    />
                  </TableCell>
                  <TableCell className="font-medium">
                    <div>{row.keyword}</div>
                    {row.intent ? (
                      <div className="text-xs text-muted-foreground capitalize">
                        {row.intent}
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusBadgeVariant(row.status)} size="sm">
                      {row.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.searchVolume?.toLocaleString() ?? "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.keywordDifficulty ?? "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.targetPosition ?? "—"}
                  </TableCell>
                  {result.competitors.map((comp) => (
                    <TableCell key={comp} className="text-right tabular-nums">
                      {row.competitorPositions[comp] ?? "—"}
                    </TableCell>
                  ))}
                  <TableCell className="text-right font-medium tabular-nums">
                    {row.opportunityScore.toLocaleString()}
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
