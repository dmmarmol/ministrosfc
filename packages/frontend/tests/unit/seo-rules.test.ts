import { describe, expect, it } from "vitest";
import { INDEXABLE_PATHS, ROBOTS_NOINDEX, isIndexable } from "../../seo-rules";

describe("isIndexable", () => {
  it.each(["/schedule", "/schedule/", "/tournaments", "/schedule?year=2025"])(
    "allows the allowlisted path %s",
    (path) => {
      expect(isIndexable(path)).toBe(true);
    },
  );

  it.each([
    "/",
    "/roster",
    "/players/abc",
    "/statistics",
    "/statistics/top-scorers",
    "/games/some-slug",
    "/tournaments/1",
    "/admin/players",
    "/profile",
    "/login",
    "/new-page",
    "/schedule/extra",
  ])("treats %s as not indexable", (path) => {
    expect(isIndexable(path)).toBe(false);
  });
});

describe("INDEXABLE_PATHS guard", () => {
  const PROTECTED_PREFIXES = ["/roster", "/players", "/statistics", "/games"];

  it("lists only exact paths that start with a slash", () => {
    for (const path of INDEXABLE_PATHS) {
      expect(path.startsWith("/")).toBe(true);
      expect(path).not.toMatch(/[*:]/);
    }
  });

  it("never lists a page that shows player data", () => {
    expect(INDEXABLE_PATHS).not.toContain("/");
    for (const path of INDEXABLE_PATHS) {
      for (const prefix of PROTECTED_PREFIXES) {
        expect(path.startsWith(prefix)).toBe(false);
      }
    }
  });
});

describe("ROBOTS_NOINDEX", () => {
  it("blocks indexing, link following, caching and snippets", () => {
    for (const directive of ["noindex", "nofollow", "noarchive", "nosnippet"]) {
      expect(ROBOTS_NOINDEX).toContain(directive);
    }
  });
});
