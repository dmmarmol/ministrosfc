import { ROBOTS_NOINDEX, isIndexable } from "../../seo-rules";

/**
 * Default robots meta tag for the current page (spec 037): do-not-index everywhere, except on the
 * routes allowlisted in `seo-rules.ts`. The server adds the same rule as an `X-Robots-Tag`
 * header; this keeps the tag in the server-rendered head too.
 */
export function useRobotsMeta() {
  const route = useRoute();
  useSeoMeta({
    robots: () => (isIndexable(route.path) ? undefined : ROBOTS_NOINDEX),
  });
}
