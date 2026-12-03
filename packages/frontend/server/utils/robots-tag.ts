import { ROBOTS_NOINDEX, isIndexable } from "../../seo-rules";
import { isExemptPath } from "./bot-protection";

/**
 * Value for the `X-Robots-Tag` response header, or `undefined` when none applies.
 *
 * Outside production every page is hidden from search engines. In production every page is too,
 * except the exact paths allowlisted in `seo-rules.ts`. Static assets are never tagged.
 */
export function robotsTagFor(
  pathname: string,
  appEnv: string | undefined,
): string | undefined {
  if (isExemptPath(pathname)) return undefined;
  if (appEnv !== "production") return ROBOTS_NOINDEX;
  return isIndexable(pathname) ? undefined : ROBOTS_NOINDEX;
}
