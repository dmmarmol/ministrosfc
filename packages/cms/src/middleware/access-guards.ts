/**
 * Reusable access guards for protected endpoints.
 *
 * Each guard is ONE middleware array that verifies the Bearer token
 * (`authenticate`: 401 when missing, malformed, invalid or expired) and then
 * checks the role (`requireRole`: 403 when the role is too low). Routes declare
 * a single guard instead of repeating `authenticate, requireRole(...)`:
 *
 *   router.patch("/:id/thing", requireEditorAccess, validate(schema), handler);
 *
 * To protect another admin endpoint, replace its inline
 * `authenticate, requireRole("EDITOR")` pair with `requireEditorAccess`
 * (or `requireAdminAccess` for admin-only endpoints). The acting user comes
 * from the verified token (`req.user`), never from the request body.
 */
import type { RequestHandler } from "express";
import { authenticate } from "./auth";
import { requireRole } from "./rbac";

/** Verified token required; EDITOR and ADMIN roles pass. */
export const requireEditorAccess: RequestHandler[] = [
  authenticate,
  requireRole("EDITOR"),
];

/** Verified token required; only the ADMIN role passes. */
export const requireAdminAccess: RequestHandler[] = [
  authenticate,
  requireRole("ADMIN"),
];
