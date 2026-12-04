// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ROBOTS_NOINDEX } from "../../seo-rules";
import { robotsTagFor } from "../../server/utils/robots-tag";

describe("robotsTagFor", () => {
  it.each([
    "/players/abc",
    "/roster",
    "/statistics/top-scorers",
    "/games/some-slug",
    "/",
    "/tournaments/1",
    "/admin/players",
    "/profile",
    "/a-page-added-later",
  ])("marks %s as not indexable in production", (path) => {
    expect(robotsTagFor(path, "production")).toBe(ROBOTS_NOINDEX);
  });

  it.each(["/schedule", "/tournaments"])(
    "leaves the allowlisted %s indexable in production",
    (path) => {
      expect(robotsTagFor(path, "production")).toBeUndefined();
    },
  );

  it.each(["development", "staging", undefined])(
    "marks every page not indexable when APP_ENV is %s",
    (env) => {
      expect(robotsTagFor("/schedule", env)).toBe(ROBOTS_NOINDEX);
      expect(robotsTagFor("/roster", env)).toBe(ROBOTS_NOINDEX);
    },
  );

  it.each([
    "/_nuxt/entry.js",
    "/favicon.jpeg",
    "/robots.txt",
    "/images/logo.png",
    "/sw.js",
    "/manifest.webmanifest",
    "/icons/icon-512.png",
  ])(
    "does not tag the asset %s in any environment",
    (path) => {
      expect(robotsTagFor(path, "production")).toBeUndefined();
      expect(robotsTagFor(path, "development")).toBeUndefined();
    },
  );
});
