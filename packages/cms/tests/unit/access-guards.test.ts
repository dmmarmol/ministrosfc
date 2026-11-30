import type { Request, Response, NextFunction, RequestHandler } from "express";
import jwt from "jsonwebtoken";
import {
  requireEditorAccess,
  requireAdminAccess,
} from "../../src/middleware/access-guards";

const SECRET =
  "test-secret-key-at-least-64-chars-long-for-test-suite-only-do-not-use";

const token = (role: string, userId = "user-1") =>
  jwt.sign({ userId, role }, SECRET, { expiresIn: "1h" });

const expiredToken = () =>
  jwt.sign({ userId: "user-1", role: "ADMIN" }, SECRET, { expiresIn: -1 });

function makeRes() {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res as Response & { status: jest.Mock; json: jest.Mock };
}

/** Runs a guard (single handler or array) the way Express chains it. */
function runGuard(
  guard: RequestHandler | RequestHandler[],
  authorization?: string,
) {
  const handlers = Array.isArray(guard) ? guard : [guard];
  const req = { headers: { authorization } } as unknown as Request;
  const res = makeRes();
  let reachedEnd = false;

  const step = (index: number): void => {
    const handler = handlers[index];
    if (!handler) {
      reachedEnd = true;
      return;
    }
    const next: NextFunction = () => step(index + 1);
    handler(req, res, next);
  };
  step(0);

  return { req, res, reachedEnd };
}

describe("requireEditorAccess", () => {
  it("rejects a request without an Authorization header with 401", () => {
    const { res, reachedEnd } = runGuard(requireEditorAccess);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(reachedEnd).toBe(false);
  });

  it.each(["Basic abc", "Bearer", "Bearer not-a-jwt"])(
    "rejects a malformed header (%s) with 401",
    (header) => {
      const { res, reachedEnd } = runGuard(requireEditorAccess, header);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(reachedEnd).toBe(false);
    },
  );

  it("rejects a token signed with another secret with 401", () => {
    const forged = jwt.sign({ userId: "u", role: "ADMIN" }, "other-secret", {
      expiresIn: "1h",
    });
    const { res, reachedEnd } = runGuard(requireEditorAccess, `Bearer ${forged}`);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(reachedEnd).toBe(false);
  });

  it("rejects an expired token with 401 and TOKEN_EXPIRED", () => {
    const { res, reachedEnd } = runGuard(
      requireEditorAccess,
      `Bearer ${expiredToken()}`,
    );
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: "TOKEN_EXPIRED" }),
    );
    expect(reachedEnd).toBe(false);
  });

  it.each(["PLAYER", "DT"])("rejects a %s token with 403", (role) => {
    const { res, reachedEnd } = runGuard(
      requireEditorAccess,
      `Bearer ${token(role)}`,
    );
    expect(res.status).toHaveBeenCalledWith(403);
    expect(reachedEnd).toBe(false);
  });

  it.each(["EDITOR", "ADMIN"])("lets a %s token through", (role) => {
    const { req, res, reachedEnd } = runGuard(
      requireEditorAccess,
      `Bearer ${token(role, "acting-user")}`,
    );
    expect(res.status).not.toHaveBeenCalled();
    expect(reachedEnd).toBe(true);
    expect(req.user).toMatchObject({ userId: "acting-user", role });
  });
});

describe("requireAdminAccess", () => {
  it("rejects a missing token with 401", () => {
    const { res, reachedEnd } = runGuard(requireAdminAccess);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(reachedEnd).toBe(false);
  });

  it("rejects an EDITOR token with 403", () => {
    const { res, reachedEnd } = runGuard(
      requireAdminAccess,
      `Bearer ${token("EDITOR")}`,
    );
    expect(res.status).toHaveBeenCalledWith(403);
    expect(reachedEnd).toBe(false);
  });

  it("lets an ADMIN token through", () => {
    const { res, reachedEnd } = runGuard(
      requireAdminAccess,
      `Bearer ${token("ADMIN")}`,
    );
    expect(res.status).not.toHaveBeenCalled();
    expect(reachedEnd).toBe(true);
  });
});
