import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(__dirname, "../..");
const config = readFileSync(join(ROOT, "nuxt.config.ts"), "utf8");
const sheetCss = readFileSync(join(ROOT, "src/assets/sheet.css"), "utf8");

/** Value of a CSS custom property declared at the top level of sheet.css. */
function token(name: string): string {
  const match = sheetCss.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})\\s*;`));
  if (!match) throw new Error(`--${name} not found in sheet.css`);
  return match[1]!.toLowerCase();
}

function manifestValue(key: string): string {
  const match = config.match(new RegExp(`${key}:\\s*"([^"]+)"`));
  if (!match) throw new Error(`${key} not found in the manifest config`);
  return match[1]!;
}

describe("web app manifest (spec 038)", () => {
  it("uses the sheet paper and ink colours", () => {
    expect(manifestValue("background_color").toLowerCase()).toBe(token("sheet-paper"));
    expect(manifestValue("theme_color").toLowerCase()).toBe(token("sheet-ink"));
  });

  it("is a standalone Spanish app that starts at the home page", () => {
    expect(manifestValue("display")).toBe("standalone");
    expect(manifestValue("lang")).toBe("es-AR");
    expect(manifestValue("start_url")).toBe("/");
    expect(manifestValue("scope")).toBe("/");
  });

  it("declares icon files that exist with the declared size", () => {
    const icons = [...config.matchAll(/src:\s*"(\/icons\/[^"]+)",\s*sizes:\s*"(\d+)x(\d+)"/g)];
    expect(icons.map((m) => m[1])).toEqual([
      "/icons/icon-192.png",
      "/icons/icon-512.png",
      "/icons/icon-maskable-512.png",
    ]);
    for (const [, src, width, height] of icons) {
      const file = join(ROOT, "public", src!);
      expect(existsSync(file)).toBe(true);
      const png = readFileSync(file);
      expect(png.readUInt32BE(16)).toBe(Number(width));
      expect(png.readUInt32BE(20)).toBe(Number(height));
    }
    expect(existsSync(join(ROOT, "public/icons/apple-touch-icon.png"))).toBe(true);
  });
});
