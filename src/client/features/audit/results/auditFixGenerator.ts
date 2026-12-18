export type FixSnippet = {
  id: string;
  label: string;
  language: string;
  code: string;
};

function safePathname(url: string): string {
  try {
    return new URL(url).pathname || "/";
  } catch {
    return "/";
  }
}

function titleFromUrl(url: string): string {
  const path = safePathname(url).replace(/^\/|\/$/g, "");
  if (!path) return "Your Brand | Main Value Proposition";
  const last = path.split("/").pop() ?? "Page";
  const humanized = last
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
  return `${humanized} | Your Brand`;
}

export function generateAuditFixSnippets(
  issueType: string,
  sampleUrl: string,
  details?: Record<string, unknown> | null,
): FixSnippet[] | null {
  const pathname = safePathname(sampleUrl);
  const suggestedTitle = titleFromUrl(sampleUrl);
  const suggestedDesc = `Discover ${suggestedTitle.split(" | ")[0]}. Clear overview, key benefits, and practical next steps.`;

  switch (issueType) {
    case "missing-title":
    case "title-too-long":
    case "title-too-short":
      return [
        {
          id: "html",
          label: "HTML",
          language: "html",
          code: `<title>${suggestedTitle.slice(0, 60)}</title>`,
        },
        {
          id: "nextjs",
          label: "Next.js",
          language: "ts",
          code: `export const metadata = {\n  title: "${suggestedTitle.slice(0, 60)}",\n};`,
        },
      ];

    case "missing-meta-description":
    case "meta-description-too-long":
    case "meta-description-too-short":
      return [
        {
          id: "html",
          label: "HTML",
          language: "html",
          code: `<meta name="description" content="${suggestedDesc.slice(0, 155)}" />`,
        },
        {
          id: "nextjs",
          label: "Next.js",
          language: "ts",
          code: `export const metadata = {\n  description: "${suggestedDesc.slice(0, 155)}",\n};`,
        },
      ];

    case "missing-h1":
    case "multiple-h1":
      return [
        {
          id: "html",
          label: "HTML",
          language: "html",
          code: `<!-- Keep exactly one semantic H1 per page -->\n<h1>${suggestedTitle.split(" | ")[0]}</h1>\n<!-- Use <h2>/<h3> for sub-sections and banners -->`,
        },
      ];

    case "missing-canonical":
    case "canonical-mismatch":
      return [
        {
          id: "html",
          label: "HTML",
          language: "html",
          code: `<link rel="canonical" href="${sampleUrl}" />`,
        },
        {
          id: "nextjs",
          label: "Next.js",
          language: "ts",
          code: `export const metadata = {\n  alternates: {\n    canonical: "${sampleUrl}",\n  },\n};`,
        },
      ];

    case "missing-og-tags":
    case "missing-social-tags":
      return [
        {
          id: "html",
          label: "HTML",
          language: "html",
          code: [
            `<meta property="og:type" content="website" />`,
            `<meta property="og:url" content="${sampleUrl}" />`,
            `<meta property="og:title" content="${suggestedTitle.slice(0, 60)}" />`,
            `<meta property="og:description" content="${suggestedDesc.slice(0, 155)}" />`,
            `<meta property="og:image" content="https://YOUR-DOMAIN.com/og-image.jpg" />`,
          ].join("\n"),
        },
        {
          id: "nextjs",
          label: "Next.js",
          language: "ts",
          code: `export const metadata = {\n  openGraph: {\n    title: "${suggestedTitle.slice(0, 60)}",\n    description: "${suggestedDesc.slice(0, 155)}",\n    url: "${sampleUrl}",\n    type: "website",\n    images: [{ url: "/og-image.jpg", width: 1200, height: 630 }],\n  },\n};`,
        },
      ];

    case "missing-alt-text":
      return [
        {
          id: "html",
          label: "HTML",
          language: "html",
          code: `<img src="/path/to/image.webp" alt="Concise description of the image subject" loading="lazy" />`,
        },
      ];

    case "broken-internal-link":
    case "redirect-chain":
    case "server-error": {
      const target =
        typeof details?.targetUrl === "string"
          ? safePathname(details.targetUrl)
          : pathname;
      return [
        {
          id: "nextjs",
          label: "Next.js 301",
          language: "js",
          code: `// next.config.js\nasync redirects() {\n  return [\n    {\n      source: "${target}",\n      destination: "/NEW-DESTINATION-PATH",\n      permanent: true,\n    },\n  ];\n}`,
        },
        {
          id: "nginx",
          label: "Nginx 301",
          language: "nginx",
          code: `location = ${target} {\n  return 301 /NEW-DESTINATION-PATH;\n}`,
        },
      ];
    }

    case "blocked-page":
    case "rate-limited-page":
      return [
        {
          id: "cloudflare",
          label: "Cloudflare WAF",
          language: "text",
          code: `# Cloudflare → Security → WAF → Custom Rules\n# Action: Skip (All remaining custom rules / Bot Fight Mode)\n(http.user_agent contains "StarSeo-Audit")`,
        },
      ];

    case "missing-viewport":
      return [
        {
          id: "html",
          label: "HTML",
          language: "html",
          code: `<meta name="viewport" content="width=device-width, initial-scale=1" />`,
        },
      ];

    default:
      return null;
  }
}
