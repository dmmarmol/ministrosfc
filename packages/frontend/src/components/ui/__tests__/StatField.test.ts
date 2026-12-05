import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import StatField from "../StatField.vue";

const mountField = (props: Record<string, unknown> = {}) =>
  mount(StatField, { props: { modelValue: 2, ...props } });

describe("UiStatField", () => {
  it("shows the value as plain text, with no input and no border", () => {
    const w = mountField();
    expect(w.find("input").exists()).toBe(false);
    expect(w.text()).toBe("2");
    expect(w.classes()).not.toContain("ring-1");
  });

  it("shows the empty text for zero and a dash for no value", () => {
    expect(mountField({ modelValue: 0 }).text()).toBe("0");
    expect(mountField({ modelValue: 0, emptyText: "-" }).text()).toBe("-");
    expect(mountField({ modelValue: null }).text()).toBe("–");
  });

  it("turns into an input when clicked", async () => {
    const w = mountField();
    await w.get(".editable-cell").trigger("click");
    const input = w.get("input");
    expect((input.element as HTMLInputElement).value).toBe("2");
  });

  it("turns into an input from the keyboard", async () => {
    const w = mountField();
    await w.get("[role=button]").trigger("keydown", { key: "Enter" });
    expect(w.find("input").exists()).toBe(true);
  });

  it("passes the number attributes to the input", async () => {
    const w = mountField({ type: "number", min: 0, max: 99, step: 1 });
    await w.get(".editable-cell").trigger("click");
    const input = w.get("input");
    expect(input.attributes("type")).toBe("number");
    expect(input.attributes("min")).toBe("0");
    expect(input.attributes("max")).toBe("99");
    expect(input.attributes("step")).toBe("1");
  });

  it("commits the typed text on Enter and goes back to plain text", async () => {
    const w = mountField();
    await w.get(".editable-cell").trigger("click");
    await w.get("input").setValue("5");
    await w.get("input").trigger("keydown", { key: "Enter" });
    expect(w.emitted("commit")).toEqual([["5"]]);
    expect(w.find("input").exists()).toBe(false);
  });

  it("drops the typed text on Escape and on blur by default", async () => {
    const w = mountField();
    await w.get(".editable-cell").trigger("click");
    await w.get("input").setValue("5");
    await w.get("input").trigger("keydown", { key: "Escape" });
    await w.get(".editable-cell").trigger("click");
    await w.get("input").setValue("6");
    await w.get("input").trigger("blur");
    expect(w.emitted("commit")).toBeUndefined();
    expect(w.find("input").exists()).toBe(false);
  });

  it("keeps the typed text on blur with commitOnBlur", async () => {
    const w = mountField({ commitOnBlur: true });
    await w.get(".editable-cell").trigger("click");
    await w.get("input").setValue("7");
    await w.get("input").trigger("blur");
    expect(w.emitted("commit")).toEqual([["7"]]);
  });

  it("marks an invalid value with an error border even when it is not being edited", () => {
    expect(mountField({ invalid: true }).classes()).toContain("ring-error");
  });
});
