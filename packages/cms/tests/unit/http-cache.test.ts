import type { Response } from "express";
import { setCacheControl } from "../../src/utils/http-cache";

const makeRes = () => ({ setHeader: jest.fn() }) as unknown as Response & { setHeader: jest.Mock };

describe("setCacheControl", () => {
  const original = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = original;
  });

  it.each(["production", "test"])("keeps the route's policy when NODE_ENV is %s", (env) => {
    process.env.NODE_ENV = env;
    const res = makeRes();
    setCacheControl(res, "public, max-age=300");
    expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "public, max-age=300");
  });

  it("makes the browser revalidate in development so edits show on the next navigation", () => {
    process.env.NODE_ENV = "development";
    const res = makeRes();
    setCacheControl(res, "public, max-age=300");
    expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "no-cache");
  });

  it("never weakens a private policy in development", () => {
    process.env.NODE_ENV = "development";
    const res = makeRes();
    setCacheControl(res, "private, no-store");
    expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  });
});
