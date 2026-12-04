import { describe, expect, it } from "vitest";
import {
  isApiPath,
  isDeniedPath,
  isStatisticsPath,
  isStorable,
  shouldStore,
} from "../rules";

const get = (headers: Record<string, string> = {}, method = "GET") =>
  new Request("https://api.example.com/api/v1/games", { method, headers });

describe("isDeniedPath", () => {
  it.each([
    "/admin",
    "/admin/users",
    "/profile",
    "/profile/player",
    "/login",
    "/register",
    "/auth/google/callback",
    "/logout",
    "/games/123/signup",
    "/api/v1/auth/login",
    "/api/v1/users/me",
    "/api/v1/admin/settings",
    "/api/v1/settings",
  ])("never stores or serves %s", (path) => {
    expect(isDeniedPath(path)).toBe(true);
  });

  it.each([
    "/",
    "/schedule",
    "/roster",
    "/games/123",
    "/statistics/top-scorers",
    "/api/v1/games",
    "/api/v1/statistics/top-scorers",
    "/administrators",
    "/profiles",
  ])("allows %s", (path) => {
    expect(isDeniedPath(path)).toBe(false);
  });
});

describe("isStorable", () => {
  it("accepts an anonymous GET", () => {
    expect(isStorable(get())).toBe(true);
  });

  it("rejects any request that carries a sign-in token", () => {
    expect(isStorable(get({ Authorization: "Bearer abc" }))).toBe(false);
    expect(isStorable(get({ authorization: "Bearer abc" }))).toBe(false);
  });

  it("rejects everything that is not a GET", () => {
    expect(isStorable(get({}, "POST"))).toBe(false);
    expect(isStorable(get({}, "PUT"))).toBe(false);
    expect(isStorable(get({}, "DELETE"))).toBe(false);
  });
});

describe("isStatisticsPath", () => {
  it.each([
    "/statistics",
    "/statistics/top-scorers",
    "/players/42",
    "/games/7",
    "/tournaments",
    "/tournaments/3",
    "/api/v1/statistics/team",
    "/api/v1/players",
    "/api/v1/games/7/participants",
    "/api/v1/tournaments",
  ])("treats %s as statistics content", (path) => {
    expect(isStatisticsPath(path)).toBe(true);
  });

  it.each(["/", "/schedule", "/roster", "/offline", "/_nuxt/a.js", "/api/v1/settings", "/playersX"])(
    "does not treat %s as statistics content",
    (path) => {
      expect(isStatisticsPath(path)).toBe(false);
    },
  );
});

describe("isApiPath", () => {
  it("recognises the API by its path, on any origin", () => {
    expect(isApiPath("/api/v1/games")).toBe(true);
    expect(isApiPath("/api/v1")).toBe(false);
    expect(isApiPath("/schedule")).toBe(false);
  });
});

describe("shouldStore", () => {
  it("stores only a plain 200 response", () => {
    expect(shouldStore({ status: 200, redirected: false })).toBe(true);
  });

  it("does not store errors, redirects or opaque responses", () => {
    expect(shouldStore({ status: 404, redirected: false })).toBe(false);
    expect(shouldStore({ status: 401, redirected: false })).toBe(false);
    expect(shouldStore({ status: 302, redirected: false })).toBe(false);
    expect(shouldStore({ status: 200, redirected: true })).toBe(false);
    expect(shouldStore({ status: 0, redirected: false })).toBe(false);
  });
});
