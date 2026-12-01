import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import Select from "../Select.vue";

// Spec 025 (FR-010): the public status filter keeps its options, and "Auto" /
// statusMode never show up outside the admin panel.
const options = (props: Record<string, unknown>) =>
  mount(Select, { props })
    .findAll("option")
    .filter((o) => o.attributes("value") !== "")
    .map((o) => o.text());

describe("UiPlayerStatusSelect (public filter) is unchanged", () => {
  it("offers only Activos and Inactivos", () => {
    expect(options({})).toEqual(["Activos", "Inactivos"]);
  });

  it("offers Activo and Inactivo for a single player", () => {
    expect(options({ singlePlayer: true })).toEqual(["Activo", "Inactivo"]);
  });

  it("adds only the all-states option when asked", () => {
    expect(options({ includeAll: true })).toEqual([
      "Todos los estados",
      "Activos",
      "Inactivos",
    ]);
  });
});

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return name === "__tests__" ? [] : sourceFiles(path);
    }
    return /\.(vue|ts)$/.test(name) ? [path] : [];
  });
}

describe("admin-only status control stays in the admin panel", () => {
  const srcRoot = join(__dirname, "../../../../..");
  const isAdmin = (file: string) => {
    const rel = relative(srcRoot, file).split(sep).join("/");
    return (
      rel.startsWith("pages/admin/") ||
      rel.startsWith("components/pages/admin/") ||
      rel.startsWith("components/admin/") ||
      rel.startsWith("layouts/admin") ||
      rel.startsWith("composables/admin/") ||
      rel === "composables/usePlayers.ts" || // typed transport shared with the admin
      rel === "utils/player-status.ts"
    );
  };

  it("no public file references PlayerStatusSelectionSelect or statusMode", () => {
    const offenders = sourceFiles(srcRoot)
      .filter((file) => !isAdmin(file))
      .filter((file) => {
        const text = readFileSync(file, "utf8");
        return (
          text.includes("PlayerStatusSelectionSelect") ||
          text.includes("statusMode") ||
          text.includes("StatusMode")
        );
      })
      .map((file) => relative(srcRoot, file));

    expect(offenders).toEqual([]);
  });
});
