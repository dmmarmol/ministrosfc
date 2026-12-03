import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import YearSelect from "../YearSelect.vue";

const options = (w: ReturnType<typeof mount>) =>
  w.findAll("option").map((o) => ({
    value: (o.element as HTMLOptionElement).value,
    text: o.text(),
  }));

describe("YearSelect", () => {
  it("offers Todos first, then the years in the given order", () => {
    const w = mount(YearSelect, { props: { years: [2026, 2025, 2024], modelValue: "" } });
    expect(options(w)).toEqual([
      { value: "", text: "Todos" },
      { value: "2026", text: "2026" },
      { value: "2025", text: "2025" },
      { value: "2024", text: "2024" },
    ]);
  });

  it("renders only Todos when there are no years", () => {
    const w = mount(YearSelect, { props: { years: [], modelValue: "" } });
    expect(options(w)).toEqual([{ value: "", text: "Todos" }]);
  });

  it("shows the current value", () => {
    const w = mount(YearSelect, { props: { years: [2026, 2025], modelValue: "2025" } });
    expect((w.get("select").element as HTMLSelectElement).value).toBe("2025");
  });

  it("emits the chosen year, and an empty string for Todos", async () => {
    const w = mount(YearSelect, { props: { years: [2026, 2025], modelValue: "" } });
    await w.get("select").setValue("2026");
    await w.get("select").setValue("");
    expect(w.emitted("update:modelValue")).toEqual([["2026"], [""]]);
  });

  it("links the visible label to the select through the id", () => {
    const w = mount(YearSelect, { props: { years: [2026], modelValue: "", id: "year" } });
    expect(w.get("select").attributes("id")).toBe("year");
    expect(w.get("label").attributes("for")).toBe("year");
    expect(w.get("label").text()).toContain("Año");
  });

  it("accepts a custom label", () => {
    const w = mount(YearSelect, {
      props: { years: [2026], modelValue: "", label: "Temporada" },
    });
    expect(w.get("label").text()).toContain("Temporada");
  });
});
