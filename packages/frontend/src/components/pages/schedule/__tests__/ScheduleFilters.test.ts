import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import ScheduleFilters from "../ScheduleFilters.vue";

const teams = [
  { id: "t1", name: "Rival Uno" },
  { id: "t2", name: "Rival Dos" },
];

const mountFilters = (props: Record<string, unknown> = {}) =>
  mount(ScheduleFilters, {
    props: { teams, years: [2026, 2025], opponent: "", limit: "50", year: "", ...props },
  });

const texts = (w: ReturnType<typeof mount>, selector: string) =>
  w.get(selector).findAll("option").map((o) => o.text());

describe("ScheduleFilters", () => {
  it("renders the Rival, Cantidad and Año controls with their ids", () => {
    const w = mountFilters();
    expect(w.find("select#opponentFilter").exists()).toBe(true);
    expect(w.find("select#limit").exists()).toBe(true);
    expect(w.find("select#year").exists()).toBe(true);
    const labels = w.findAll("label").map((l) => l.text());
    expect(labels.some((l) => l.includes("Rival"))).toBe(true);
    expect(labels.some((l) => l.includes("Cantidad"))).toBe(true);
    expect(labels.some((l) => l.includes("Año"))).toBe(true);
  });

  it("offers 25, 50, 100 and Todos for the count, in that order", () => {
    const w = mountFilters();
    expect(texts(w, "select#limit")).toEqual(["25", "50", "100", "Todos"]);
    const values = w.get("select#limit").findAll("option").map((o) => (o.element as HTMLOptionElement).value);
    expect(values).toEqual(["25", "50", "100", "ALL"]);
  });

  it("offers Todos plus the teams for the rival", () => {
    const w = mountFilters();
    expect(texts(w, "select#opponentFilter")).toEqual(["Todos", "Rival Uno", "Rival Dos"]);
  });

  it("offers Todos plus the years for the year", () => {
    const w = mountFilters();
    expect(texts(w, "select#year")).toEqual(["Todos", "2026", "2025"]);
  });

  it("reflects the current values", () => {
    const w = mountFilters({ opponent: "t2", limit: "100", year: "2025" });
    expect((w.get("select#opponentFilter").element as HTMLSelectElement).value).toBe("t2");
    expect((w.get("select#limit").element as HTMLSelectElement).value).toBe("100");
    expect((w.get("select#year").element as HTMLSelectElement).value).toBe("2025");
  });

  it("emits model updates for each control", async () => {
    const w = mountFilters();
    await w.get("select#opponentFilter").setValue("t1");
    await w.get("select#limit").setValue("ALL");
    await w.get("select#year").setValue("2026");
    expect(w.emitted("update:opponent")).toEqual([["t1"]]);
    expect(w.emitted("update:limit")).toEqual([["ALL"]]);
    expect(w.emitted("update:year")).toEqual([["2026"]]);
  });
});
