import { Download, Loader2 } from "lucide-react";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/client/components/ui/table";
import { exportRows } from "@/client/lib/exportRows";
import type { BacklinkGapResult } from "@/types/schemas/gap";

export function BacklinkGapTab({
  result,
  isPending,
}: {
  result: BacklinkGapResult | null;
  isPending: boolean;
}) {
  const rows = result?.rows ?? [];

  const handleExportCsv = async () => {
    if (!result || rows.length === 0) return;
    const headers = [
      "Referring Domain",
      "Rank",
      "Competitors Linked",
      ...result.competitors,
      "Total Backlinks",
      "Dofollow",
      "Spam Score",
    ];
    const dataRows = rows.map((r) => [
      r.domain,
      r.rank ?? "",
      r.competitorCount,
      ...result.competitors.map((c) => r.competitorLinks[c]?.backlinks ?? 0),
      r.totalCompetitorBacklinks,
      r.dofollow === null ? "" : r.dofollow ? "yes" : "no",
      r.spamScore ?? "",
    ]);
    await exportRows({
      format: "csv",
      feature: "backlink_gap",
      headers,
      rows: dataRows,
      filename: `${result.targetDomain}-backlink-gap`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {result ? (
            <>
              <span>
                {rows.length} referring domains link to competitors but not{" "}
                <strong className="text-foreground">{result.targetDomain}</strong>
              </span>
              {result.cached ? (
                <Badge variant="outline" size="sm">
                  Cached 24h
                </Badge>
              ) : null}
            </>
          ) : (
            <span>Discover domains linking to competitors but missing from yours.</span>
          )}
        </div>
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

      {isPending ? (
        <div className="flex items-center justify-center rounded-lg border border-border p-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" />
          Analyzing competitor backlink intersections...
        </div>
      ) : !result ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Enter 1–3 competitor domains above and click Compare to find referring domain opportunities.
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          No unique competitor referring domains found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Referring Domain</TableHead>
                <TableHead className="text-right">Rank</TableHead>
                <TableHead className="text-right">Comps Linked</TableHead>
                {result.competitors.map((comp) => (
                  <TableHead key={comp} className="text-right">
                    {comp}
                  </TableHead>
                ))}
                <TableHead>Follow</TableHead>
                <TableHead className="text-right">Spam</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.domain}>
                  <TableCell className="font-medium">{row.domain}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.rank ?? "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <Badge variant="secondary" size="sm">
                      {row.competitorCount}/{result.competitors.length}
                    </Badge>
                  </TableCell>
                  {result.competitors.map((comp) => (
                    <TableCell key={comp} className="text-right tabular-nums">
                      {row.competitorLinks[comp]?.backlinks ?? 0}
                    </TableCell>
                  ))}
                  <TableCell>
                    {row.dofollow === true ? (
                      <Badge variant="default" size="sm">
                        dofollow
                      </Badge>
                    ) : row.dofollow === false ? (
                      <Badge variant="outline" size="sm">
                        nofollow
                      </Badge>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.spamScore ?? "—"}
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
