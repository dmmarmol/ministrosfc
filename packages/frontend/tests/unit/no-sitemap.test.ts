// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "../..");

describe("no sitemap (FR-007)", () => {
  it.each([
    "server/routes/sitemap.xml.ts",
    "server/routes/sitemap_index.xml.ts",
    "server/api/sitemap.ts",
    "src/public/sitemap.xml",
    "public/sitemap.xml",
  ])("does not ship %s", (file) => {
    expect(existsSync(join(ROOT, file))).toBe(false);
  });

  it("does not register a sitemap module in the Nuxt config", () => {
    const config = readFileSync(join(ROOT, "nuxt.config.ts"), "utf8");
    expect(config).not.toMatch(/sitemap/i);
  });
});
