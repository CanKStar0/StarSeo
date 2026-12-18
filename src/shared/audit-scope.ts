/**
 * Helpers for restricting a site audit crawl to a subfolder path prefix
 * (for example, "/blog" or "/en/docs").
 */
export function normalizeAuditPathPrefix(
  raw?: string | null,
): string | null {
  if (!raw) return null;
  let value = raw.trim();
  if (!value) return null;

  // Allow pasting a full URL; extract only its pathname.
  if (/^https?:\/\//i.test(value)) {
    try {
      value = new URL(value).pathname;
    } catch {
      return null;
    }
  }

  // Strip query string and hash fragments.
  const qIndex = value.indexOf("?");
  if (qIndex >= 0) value = value.slice(0, qIndex);
  const hIndex = value.indexOf("#");
  if (hIndex >= 0) value = value.slice(0, hIndex);

  if (!value.startsWith("/")) {
    value = `/${value}`;
  }

  // Collapse duplicate slashes and drop trailing slash(es).
  value = value.replace(/\/+/g, "/").replace(/\/+$/, "");

  if (!value || value === "/") return null;
  return value;
}

export function isUrlInAuditScope(
  url: string,
  scopePath: string | null | undefined,
): boolean {
  const normalizedPrefix = normalizeAuditPathPrefix(scopePath);
  if (!normalizedPrefix) return true;

  try {
    const pathname = new URL(url).pathname.replace(/\/+$/, "") || "/";
    return (
      pathname === normalizedPrefix ||
      pathname.startsWith(`${normalizedPrefix}/`)
    );
  } catch {
    return false;
  }
}
