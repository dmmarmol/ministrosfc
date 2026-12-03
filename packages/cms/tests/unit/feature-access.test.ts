import type { Request, Response, NextFunction } from "express";
import {
  featureCacheControl,
  requireAuthUnlessFeature,
} from "../../src/middleware/feature-access";
import { SettingsService } from "../../src/services/SettingsService";
import { authenticate, optionalAuthenticate } from "../../src/middleware/auth";
import { AppSettingKey } from "@ministrosfc/shared";

jest.mock("../../src/services/SettingsService", () => ({
  SettingsService: { isEnabled: jest.fn() },
}));
jest.mock("../../src/middleware/auth", () => ({
  authenticate: jest.fn(),
  optionalAuthenticate: jest.fn(),
}));

const KEY = AppSettingKey.FEATURE_STATISTICS_PUBLIC;
const isEnabled = SettingsService.isEnabled as jest.Mock;

function run(req: Partial<Request> = {}) {
  const res = { locals: {} } as unknown as Response;
  const next = jest.fn() as unknown as NextFunction;
  const done = requireAuthUnlessFeature(KEY)(req as Request, res, next);
  return { res, next, done };
}

describe("requireAuthUnlessFeature", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    (authenticate as jest.Mock).mockImplementation((_req, _res, next) => next());
    (optionalAuthenticate as jest.Mock).mockImplementation((_req, _res, next) => next());
  });

  it("lets an anonymous request through when the flag is on", async () => {
    isEnabled.mockResolvedValue(true);
    const { next, done } = run({ headers: {} });
    await done;

    expect(optionalAuthenticate).toHaveBeenCalledTimes(1);
    expect(authenticate).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith();
  });

  it("delegates to authenticate (401 without a token) when the flag is off", async () => {
    isEnabled.mockResolvedValue(false);
    const { done } = run({ headers: {} });
    await done;

    expect(authenticate).toHaveBeenCalledTimes(1);
    expect(optionalAuthenticate).not.toHaveBeenCalled();
  });

  it("stores the flag it read in res.locals.featureEnabled so handlers do not read it again", async () => {
    isEnabled.mockResolvedValue(false);
    const off = run({ headers: {} });
    await off.done;
    expect(off.res.locals.featureEnabled).toBe(false);

    isEnabled.mockResolvedValue(true);
    const on = run({ headers: {} });
    await on.done;
    expect(on.res.locals.featureEnabled).toBe(true);
    expect(isEnabled).toHaveBeenCalledTimes(2);
  });

  it("reads the flag from the settings service only, never from the request", async () => {
    isEnabled.mockResolvedValue(false);
    const { done } = run({
      headers: { "x-feature-statistics-public": "true" },
      query: { featureEnabled: "true" },
      body: { featureEnabled: true },
    } as unknown as Partial<Request>);
    await done;

    expect(isEnabled).toHaveBeenCalledWith(KEY);
    expect(authenticate).toHaveBeenCalledTimes(1);
  });

  it("propagates a flag read error to next(err) and never opens the route", async () => {
    const failure = new Error("db down");
    isEnabled.mockRejectedValue(failure);
    const { next, done } = run({ headers: {} });
    await done;

    expect(next).toHaveBeenCalledWith(failure);
    expect(authenticate).not.toHaveBeenCalled();
    expect(optionalAuthenticate).not.toHaveBeenCalled();
  });
});

describe("featureCacheControl", () => {
  it("is public for 5 minutes when the feature is on", () => {
    expect(featureCacheControl(true)).toBe("public, max-age=300");
  });

  it("is private for 5 minutes when the feature is off", () => {
    expect(featureCacheControl(false)).toBe("private, max-age=300");
  });
});
