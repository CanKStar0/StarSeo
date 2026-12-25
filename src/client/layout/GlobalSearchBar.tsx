import * as React from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { SidebarTrigger } from "@/client/components/ui/sidebar";

function looksLikeDomain(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const withoutProtocol = trimmed.replace(/^https?:\/\//i, "");
  const host = withoutProtocol.split("/")[0]?.split("?")[0]?.split("#")[0] ?? "";
  if (!host.includes(".")) return null;
  // Require at least a 2-char TLD to avoid treating "v1.2" or "node.js" typos as domains
  const parts = host.split(".");
  const tld = parts[parts.length - 1] ?? "";
  if (tld.length < 2 || !/^[a-z0-9-]+$/i.test(tld)) return null;
  return host.replace(/^www\./i, "").toLowerCase();
}

export function GlobalSearchBar({
  projectId,
}: {
  projectId: string | null;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = React.useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    if (!projectId) {
      void navigate({ to: "/projects" });
      return;
    }

    const domain = looksLikeDomain(trimmed);
    if (domain) {
      void navigate({
        to: "/p/$projectId/domain",
        params: { projectId },
        search: { domain },
      });
      return;
    }

    void navigate({
      to: "/p/$projectId/keywords",
      params: { projectId },
      search: { q: trimmed },
    });
  };

  return (
    <header className="flex shrink-0 items-center gap-3 border-b border-border bg-card px-3 py-2 md:px-6">
      <div className="md:hidden">
        <SidebarTrigger aria-label="Toggle sidebar" />
      </div>
      <form
        onSubmit={handleSubmit}
        className="flex w-full max-w-xl items-center gap-2"
        role="search"
        aria-label="Global domain or keyword lookup"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter domain or keyword..."
            aria-label="Enter domain or keyword"
            className="h-9 bg-background pl-9 text-sm"
          />
        </div>
        <Button type="submit" size="sm" className="h-9 px-4">
          Analyze
        </Button>
      </form>
    </header>
  );
}
