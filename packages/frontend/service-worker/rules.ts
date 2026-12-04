/**
 * Pure rules of the service worker (spec 038, contracts/service-worker.md): what may be kept for
 * offline use. Only public pages and anonymous API responses are ever stored; anything that
 * needs sign-in, and every request that carries a sign-in token, is left to the network.
 * No browser globals here, so Vitest can import it.
 */

/** Paths that are never stored nor served from storage (they need sign-in or must be fresh). */
const DENIED_PREFIXES = [
  "/admin",
  "/profile",
  "/login",
  "/register",
  "/auth",
  "/logout",
  "/api/v1/auth",
  "/api/v1/users",
  "/api/v1/admin",
  // Always fresh: it is also how the app learns that the statistics stopped being public.
  "/api/v1/settings",
];
const SIGNUP_PAGE = /^\/games\/[^/]+\/signup(?:\/|$)/;

/** Pages and data that show team or player statistics; purged when they stop being public. */
const STATISTICS_PREFIXES = [
  "/statistics",
  "/players",
  "/games",
  "/tournaments",
  "/api/v1/statistics",
  "/api/v1/players",
  "/api/v1/games",
  "/api/v1/tournaments",
];

function hasPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isDeniedPath(pathname: string): boolean {
  return (
    DENIED_PREFIXES.some((prefix) => hasPrefix(pathname, prefix)) ||
    SIGNUP_PAGE.test(pathname)
  );
}

export function isStatisticsPath(pathname: string): boolean {
  return STATISTICS_PREFIXES.some((prefix) => hasPrefix(pathname, prefix));
}

/** The CMS API, on its own origin: recognised by path. */
export function isApiPath(pathname: string): boolean {
  return pathname.startsWith("/api/v1/");
}

/** Only anonymous GETs may be stored: a request with a sign-in token never is. */
export function isStorable(request: Request): boolean {
  return request.method === "GET" && !request.headers.has("Authorization");
}

/** Only a plain 200 answer is worth keeping (no errors, redirects or opaque responses). */
export function shouldStore(response: {
  status: number;
  redirected: boolean;
}): boolean {
  return response.status === 200 && !response.redirected;
}
