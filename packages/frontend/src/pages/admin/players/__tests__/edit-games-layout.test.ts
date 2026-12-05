import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (file: string) =>
  readFileSync(resolve(__dirname, "..", file), "utf8");

describe("admin player pages: games panel placement (spec 039)", () => {
  it("the edit page lays the form and the panel in two columns on large screens", () => {
    const source = read("[id]/edit.vue");
    expect(source).toMatch(/lg:grid-cols-\[/);
    // Single column by default puts the panel below the form on small screens
    expect(source).toMatch(/class="grid gap-6 lg:grid-cols-/);
    expect(source.indexOf("<PlayerForm")).toBeLessThan(source.indexOf("<PlayerGamesPanel"));
    expect(source).toContain("<PlayerGamesPanel");
  });

  it("the create page never shows the games panel", () => {
    const source = read("create.vue");
    expect(source).not.toContain("PlayerGamesPanel");
    expect(source).not.toContain("usePlayerGames");
  });
});
