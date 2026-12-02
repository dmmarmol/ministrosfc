/**
 * Feature-flag access guard (spec 028, docs/guides/FEATURE_FLAGS.md).
 *
 * `requireAuthUnlessFeature(key)` protects a read-only route with a feature
 * flag: while the flag (a boolean setting) is on, the route is public
 * (`optionalAuthenticate`: a valid token still populates `req.user`); while it
 * is off, it needs a token like any protected route (`authenticate`: 401).
 *
 * - The flag is read from the settings registry on the server (stored value,
 *   or the registry default when no row exists); the request can never
 *   influence it.
 * - The value read is stored in `res.locals.featureEnabled` so the handler can
 *   choose its cache policy with `featureCacheControl` without reading the
 *   flag again (one read per request, no disagreement).
 * - Only ever use it on GET routes. A flag must never open a route that
 *   creates, changes or deletes data.
 */
import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { AppSettingKey } from "@ministrosfc/shared";
import { SettingsService } from "../services/SettingsService";
import { authenticate, optionalAuthenticate } from "./auth";

declare global {
  namespace Express {
    interface Locals {
      /** Set by `requireAuthUnlessFeature`: whether the guarded flag was on. */
      featureEnabled?: boolean;
    }
  }
}

export function requireAuthUnlessFeature(key: AppSettingKey): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    let enabled: boolean;
    try {
      enabled = await SettingsService.isEnabled(key);
    } catch (err) {
      next(err);
      return;
    }
    res.locals.featureEnabled = enabled;
    if (enabled) {
      optionalAuthenticate(req, res, next);
      return;
    }
    authenticate(req, res, next);
  };
}

/** Public cache while the feature is on, private while it is off (5 minutes). */
export function featureCacheControl(enabled: boolean): string {
  return enabled ? "public, max-age=300" : "private, max-age=300";
}
