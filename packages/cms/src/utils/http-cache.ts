import type { Response } from "express";

/**
 * Sets the Cache-Control header of a GET response.
 *
 * Public data is cached by browsers for the route's own window (production and
 * tests), which keeps repeat visits cheap. In local development (NODE_ENV
 * "development") public caching is replaced by `no-cache`: the browser keeps its
 * copy but revalidates it (cheap 304 through the ETag), so an edit shows on the
 * next navigation instead of after a manual reload. Policies that already forbid
 * storing (`no-store`) are never weakened.
 */
export function setCacheControl(res: Response, policy: string): void {
  const revalidateInDev =
    process.env.NODE_ENV === "development" && !/no-store/.test(policy);
  res.setHeader("Cache-Control", revalidateInDev ? "no-cache" : policy);
}
