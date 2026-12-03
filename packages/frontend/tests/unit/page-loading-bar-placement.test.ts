// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const layout = (name: string) => readFileSync(join(__dirname, `../../src/layouts/${name}.vue`), "utf8");

describe("page loading bar placement (spec 037)", () => {
  it.each(["sheet", "admin"])("sits right below the navigation header in the %s layout", (name) => {
    const source = layout(name);
    const headerEnd = source.indexOf("</header>");
    const bar = source.indexOf("<UiPageLoadingBar");

    expect(headerEnd).toBeGreaterThan(-1);
    expect(bar).toBeGreaterThan(headerEnd);
    // Nothing but whitespace and the bar between the header and the bar.
    expect(source.slice(headerEnd + "</header>".length, bar).trim()).toBe("");
  });

  it("is registered once in app.vue, not as a component there", () => {
    const app = readFileSync(join(__dirname, "../../src/app.vue"), "utf8");

    expect(app).toContain("usePageNavigationLoading()");
    expect(app).not.toContain("UiPageLoadingBar");
  });
});
