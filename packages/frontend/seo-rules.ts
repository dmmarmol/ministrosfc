/**
 * Search-engine indexing rule for the public site (spec 037).
 *
 * Default-closed: every page tells crawlers not to index it, not to follow its links and not to
 * keep a snippet or cached copy, because pages that show player data must never reach search
 * results. Only the exact paths listed in INDEXABLE_PATHS are open to indexing.
 *
 * Before adding a path here, confirm the page (and every component it renders) shows no
 * individual player data. `/` is not listed because the home page renders the top scorers;
 * `/tournaments/{id}` is not listed because it renders scorers too; `/games/**` shows lineups.
 *
 * Consumed by the Nitro middleware (X-Robots-Tag header) and by the app (robots meta tag), so the
 * two cannot drift. See docs/guides/SEO_INDEXING.md.
 */
export const ROBOTS_NOINDEX = "noindex, nofollow, noarchive, nosnippet";

export const INDEXABLE_PATHS = ["/schedule", "/tournaments"] as const;

/** True only for an exact allowlisted path. The query string and one trailing slash are ignored. */
export function isIndexable(pathname: string): boolean {
  const path = pathname.split(/[?#]/)[0] ?? "";
  const normalized = path.length > 1 ? path.replace(/\/$/, "") : path;
  return (INDEXABLE_PATHS as readonly string[]).includes(normalized);
}
