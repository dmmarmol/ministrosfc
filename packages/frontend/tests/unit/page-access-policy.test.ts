/**
 * Route-policy regression (spec 028, FR-009, SC-005): the feature flag only
 * opens statistics pages. Admin, profile, onboarding and game-signup pages
 * never get `publicWhenFlag`, and every `publicWhenFlag` page still declares
 * the authenticated category the constitution requires.
 */
import { describe, expect, it } from "vitest";

const pages = import.meta.glob("../../src/pages/**/*.vue", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const entries = Object.entries(pages).map(([path, source]) => ({
  path: path.replace("../../src/pages/", ""),
  source,
}));

const PROTECTED = [
  /^admin\//,
  /^profile\//,
  /^auth\//,
  /^games\/\[slug\]\/signup\.vue$/,
];

describe("page access policy", () => {
  it("finds the pages to check", () => {
    expect(entries.length).toBeGreaterThan(10);
  });

  it("never lets the statistics flag open admin, profile, onboarding or signup pages", () => {
    const protectedPages = entries.filter((e) => PROTECTED.some((rx) => rx.test(e.path)));
    expect(protectedPages.length).toBeGreaterThan(5);
    for (const page of protectedPages) {
      expect({ page: page.path, usesFlag: page.source.includes("publicWhenFlag") }).toEqual({
        page: page.path,
        usesFlag: false,
      });
    }
  });

  it("keeps sign-in requirements on protected pages", () => {
    const signup = entries.find((e) => e.path === "games/[slug]/signup.vue")!;
    expect(signup.source).toContain("requiresAuth: true");
    const profile = entries.find((e) => e.path === "profile/index.vue")!;
    expect(profile.source).toContain("requiresAuth: true");
    for (const page of entries.filter((e) => /^admin\//.test(e.path))) {
      expect({ page: page.path, auth: /requiresAuth: true/.test(page.source) }).toEqual({
        page: page.path,
        auth: true,
      });
    }
  });

  it("limits publicWhenFlag to statistics pages that also declare the authenticated meta", () => {
    const flagged = entries.filter((e) => e.source.includes("publicWhenFlag"));
    expect(flagged.map((e) => e.path).sort()).toEqual(
      [
        "statistics/players/index.vue",
        "statistics/rivals/[id].vue",
        "statistics/rivals/index.vue",
        "statistics/tournaments.vue",
        "statistics/years.vue",
      ].sort(),
    );
    for (const page of flagged) {
      expect(page.source).toContain('middleware: "auth"');
      expect(page.source).toContain("requiresAuth: true");
      expect(page.source).toContain('layout: "statistics"');
      expect(page.source).toContain("AppSettingKey.FEATURE_STATISTICS_PUBLIC");
    }
  });
});
