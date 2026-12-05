import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import LimitSelect from "../LimitSelect.vue";

describe("UiLimitSelect", () => {
  it("renders the Cantidad label and the 25, 50, 100 and Todos options", () => {
    const w = mount(LimitSelect);
    expect(w.text()).toContain("Cantidad");
    const options = w.get("select").findAll("option");
    expect(options.map((o) => o.text())).toEqual(["25", "50", "100", "Todos"]);
    expect(options.map((o) => (o.element as HTMLOptionElement).value)).toEqual([
      "25",
      "50",
      "100",
      "ALL",
    ]);
  });

  it("defaults to 50 and uses the id limit", () => {
    const w = mount(LimitSelect);
    const select = w.get("select#limit");
    expect((select.element as HTMLSelectElement).value).toBe("50");
    expect(w.get("label").attributes("for")).toBe("limit");
  });

  it("accepts another id", () => {
    const w = mount(LimitSelect, { props: { id: "gamesLimit" } });
    expect(w.find("select#gamesLimit").exists()).toBe(true);
  });

  it("emits update:modelValue when the choice changes", async () => {
    const w = mount(LimitSelect, { props: { modelValue: "50" } });
    await w.get("select").setValue("ALL");
    expect(w.emitted("update:modelValue")).toEqual([["ALL"]]);
  });
});
