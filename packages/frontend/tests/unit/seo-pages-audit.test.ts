// @vitest-environment node
import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { isIndexable } from "../../seo-rules";

const PAGES_DIR = join(__dirname, "../../src/pages");

function pageFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === "__tests__") return [];
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return pageFiles(full);
    return entry.name.endsWith(".vue") ? [full] : [];
  });
}

/** `players/[id].vue` becomes `/players/:id`, `statistics/index.vue` becomes `/statistics`. */
function routeOf(file: string): string {
  const segments = relative(PAGES_DIR, file)
    .replace(/\.vue$/, "")
    .split(sep)
    .map((s) => s.replace(/^\[(.+)\]$/, ":$1"));
  if (segments[segments.length - 1] === "index") segments.pop();
  return `/${segments.join("/")}`;
}

describe("indexable pages audit (spec 037)", () => {
  const routes = pageFiles(PAGES_DIR).map(routeOf);

  it("finds the application pages", () => {
    expect(routes.length).toBeGreaterThan(10);
  });

  it("only /schedule and /tournaments can be indexed", () => {
    const indexable = routes.filter((route) => isIndexable(route)).sort();
    // A new entry here means a page was allowlisted in seo-rules.ts. Confirm the page and
    // every component it renders show no individual player data before changing this list.
    expect(indexable).toEqual(["/schedule", "/tournaments"]);
  });
});
