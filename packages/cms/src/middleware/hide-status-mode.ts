/**
 * Spec 025 (FR-010): `Player.statusMode` exists only for the admin panel.
 * Anything that is not an EDITOR or ADMIN request gets JSON without that key,
 * wherever a player row ends up in the response, so a new `include: { player }`
 * can never leak it.
 *
 * The body now depends on the caller, so every response varies on Authorization;
 * otherwise a cache could hand an editor's copy (with statusMode) to a visitor.
 */
import type { NextFunction, Request, Response } from "express";
import { optionalAuthenticate } from "./auth";

const KEY = "statusMode";
const ROLES_THAT_SEE_IT = new Set(["EDITOR", "ADMIN"]);

function strip(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(strip);
  if (value instanceof Date) return value;
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k !== KEY) out[k] = strip(v);
    }
    return out;
  }
  return value;
}

export function hideStatusMode(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.vary("Authorization");
  const json = res.json.bind(res);
  res.json = ((body?: unknown) => {
    // Public routes never authenticate, so read the optional Bearer token here
    // (no-op when the route already set req.user)
    if (!req.user) optionalAuthenticate(req, res, () => undefined);
    const role = req.user?.role;
    return json(role && ROLES_THAT_SEE_IT.has(role) ? body : strip(body));
  }) as Response["json"];
  next();
}
