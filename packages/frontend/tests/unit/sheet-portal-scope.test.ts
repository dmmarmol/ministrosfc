import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve(__dirname, "../../src/assets/sheet.css"), "utf8");

function rulesFor(selectorPart: string) {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) => m[1]!.includes(selectorPart))
    .map((m) => ({ selector: m[1]!.trim(), body: m[2]! }));
}

// Menus, popovers and modals render in <body>, outside `.sheet-world`. Whatever
// they draw with the sheet tokens (the position label) needs the tokens in scope.
describe("sheet palette scope for portaled content", () => {
  it("defines the light tokens for .sheet-portal as well as .sheet-world", () => {
    const light = rulesFor(".sheet-portal").find((r) => r.body.includes("--sheet-ink:") && !r.selector.includes(".dark"));
    expect(light?.selector).toContain(".sheet-world");
    expect(light?.body).toContain("--sheet-ink-soft:");
  });

  it("defines the dark tokens for .dark .sheet-portal", () => {
    const dark = rulesFor(".dark .sheet-portal").find((r) => r.body.includes("--sheet-ink:"));
    expect(dark?.selector).toContain(".dark .sheet-world");
  });

  it("gives portaled content the site type and ink, like the page it was drawn from", () => {
    const type = rulesFor(".sheet-portal").find(
      (r) => r.selector.includes(".sheet-portal") && !r.selector.includes(".sheet-world") && !r.selector.includes(".dark"),
    );
    expect(type?.body).toContain("font-family: var(--sheet-type)");
    expect(type?.body).toContain("color: var(--sheet-ink)");
  });

  it("does not paint the portal scope with the page background", () => {
    const portalRules = rulesFor(".sheet-portal").filter((r) => r.selector.includes(".sheet-portal"));
    for (const r of portalRules) {
      expect(r.body).not.toMatch(/(^|[;\s])background:/);
    }
  });
});
