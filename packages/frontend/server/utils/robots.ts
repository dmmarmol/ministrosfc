/**
 * robots.txt content per environment.
 *
 * Production allows crawling of public pages and keeps private/transactional routes out of
 * search results. Every other environment (development, previews, local) blocks all crawling
 * so a non-public deployment can never be indexed or crawled into the database allowance.
 *
 * Never add a page that shows player data here: crawlers must be able to fetch it to read its
 * `noindex` (header and meta tag, see seo-rules.ts). A page blocked in robots.txt can still be
 * listed in search results from external links. Spec 037.
 */
const PRIVATE_PATHS = [
  "/admin",
  "/profile",
  "/login",
  "/register",
  "/auth",
  "/games/*/signup",
] as const;

export function buildRobotsTxt(appEnv: string | undefined): string {
  if (appEnv === "production") {
    return [
      "User-agent: *",
      ...PRIVATE_PATHS.map((path) => `Disallow: ${path}`),
      "",
    ].join("\n");
  }
  return ["User-agent: *", "Disallow: /", ""].join("\n");
}
