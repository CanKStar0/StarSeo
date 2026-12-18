import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/client/components/ui/button";
import { Checkbox } from "@/client/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/client/components/ui/dialog";
import { Input } from "@/client/components/ui/input";
import { reportsQueryKey } from "@/client/features/reports/shared";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { generateClientReport } from "@/serverFunctions/reports";
import type { ReportLanguage } from "@/types/schemas/reports";

const STORAGE_KEY = "starseo:whiteLabelReportDefaults";

type WhiteLabelDefaults = {
  language: ReportLanguage;
  brandName: string;
  brandLogoUrl: string;
  contactLine: string;
  accentColor: string;
};

const FALLBACK_DEFAULTS: WhiteLabelDefaults = {
  language: "tr",
  brandName: "StarSeo",
  brandLogoUrl: "",
  contactLine: "",
  accentColor: "#2563eb",
};

function loadDefaults(): WhiteLabelDefaults {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return FALLBACK_DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<WhiteLabelDefaults>;
    return {
      language: parsed.language === "en" ? "en" : "tr",
      brandName: parsed.brandName || "StarSeo",
      brandLogoUrl: parsed.brandLogoUrl || "",
      contactLine: parsed.contactLine || "",
      accentColor: parsed.accentColor || "#2563eb",
    };
  } catch {
    return FALLBACK_DEFAULTS;
  }
}

export function GenerateClientReportModal({
  projectId,
  open,
  onOpenChange,
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [language, setLanguage] = React.useState<ReportLanguage>("tr");
  const [clientName, setClientName] = React.useState("");
  const [brandName, setBrandName] = React.useState("StarSeo");
  const [brandLogoUrl, setBrandLogoUrl] = React.useState("");
  const [contactLine, setContactLine] = React.useState("");
  const [accentColor, setAccentColor] = React.useState("#2563eb");
  const [includeAudit, setIncludeAudit] = React.useState(true);
  const [includeRank, setIncludeRank] = React.useState(true);
  const [includeAi, setIncludeAi] = React.useState(true);
  const [includeGsc, setIncludeGsc] = React.useState(true);

  React.useEffect(() => {
    if (!open) return;
    const defaults = loadDefaults();
    setLanguage(defaults.language);
    setBrandName(defaults.brandName);
    setBrandLogoUrl(defaults.brandLogoUrl);
    setContactLine(defaults.contactLine);
    setAccentColor(defaults.accentColor);
  }, [open]);

  const mutation = useMutation({
    mutationFn: () =>
      generateClientReport({
        data: {
          projectId,
          language,
          clientName: clientName.trim() || undefined,
          brandName: brandName.trim() || "StarSeo",
          brandLogoUrl: brandLogoUrl.trim() || undefined,
          contactLine: contactLine.trim() || undefined,
          accentColor,
          includeSections: {
            audit: includeAudit,
            rankTracking: includeRank,
            aiVisibility: includeAi,
            gsc: includeGsc,
          },
        },
      }),
    onSuccess: async (res) => {
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            language,
            brandName: brandName.trim() || "StarSeo",
            brandLogoUrl: brandLogoUrl.trim(),
            contactLine: contactLine.trim(),
            accentColor,
          }),
        );
      } catch {
        // Ignore storage errors (private mode / quota).
      }
      await queryClient.invalidateQueries({
        queryKey: reportsQueryKey(projectId),
      });
      toast.success(
        language === "tr"
          ? "Müşteri raporu oluşturuldu"
          : "Client report generated",
      );
      onOpenChange(false);
      void navigate({
        to: "/p/$projectId/reports/$reportId",
        params: { projectId, reportId: res.reportId },
      });
    },
    onError: (err) => {
      toast.error(getStandardErrorMessage(err));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Generate Client SEO &amp; GEO Report</DialogTitle>
          <DialogDescription>
            Builds a white-label, print-ready HTML report from existing project
            data (0 extra API credits).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Language:
            </span>
            <Button
              type="button"
              size="sm"
              variant={language === "tr" ? "default" : "outline"}
              onClick={() => setLanguage("tr")}
            >
              Türkçe (TR)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={language === "en" ? "default" : "outline"}
              onClick={() => setLanguage("en")}
            >
              English (EN)
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="wl-client"
                className="text-xs font-medium text-muted-foreground"
              >
                Client Name (optional)
              </label>
              <Input
                id="wl-client"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Acme Corp"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="wl-brand"
                className="text-xs font-medium text-muted-foreground"
              >
                Your Brand / Agency Name
              </label>
              <Input
                id="wl-brand"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="StarSeo"
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <div className="space-y-1">
              <label
                htmlFor="wl-contact"
                className="text-xs font-medium text-muted-foreground"
              >
                Contact Line (email / phone / site)
              </label>
              <Input
                id="wl-contact"
                value={contactLine}
                onChange={(e) => setContactLine(e.target.value)}
                placeholder="hello@agency.com · agency.com"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="wl-color"
                className="text-xs font-medium text-muted-foreground"
              >
                Accent
              </label>
              <Input
                id="wl-color"
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="h-9 w-14 cursor-pointer p-1"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="wl-logo"
              className="text-xs font-medium text-muted-foreground"
            >
              Logo URL (optional, https://)
            </label>
            <Input
              id="wl-logo"
              value={brandLogoUrl}
              onChange={(e) => setBrandLogoUrl(e.target.value)}
              placeholder="https://example.com/logo.png"
            />
          </div>

          <div className="space-y-2 rounded-lg border border-border p-3">
            <div className="text-xs font-medium text-muted-foreground">
              Sections to include
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={includeAudit}
                  onCheckedChange={(v) => setIncludeAudit(Boolean(v))}
                />
                Site Audit
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={includeRank}
                  onCheckedChange={(v) => setIncludeRank(Boolean(v))}
                />
                Rank Tracking
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={includeAi}
                  onCheckedChange={(v) => setIncludeAi(Boolean(v))}
                />
                AI Visibility (GEO)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={includeGsc}
                  onCheckedChange={(v) => setIncludeGsc(Boolean(v))}
                />
                Search Console
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              ) : (
                <Sparkles data-icon="inline-start" />
              )}
              Generate Report
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
