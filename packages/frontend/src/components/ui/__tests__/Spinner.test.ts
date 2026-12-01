import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import UiSpinner from "../Spinner.vue";
import UiSheetMessage from "../Sheet/Message.vue";

describe("UiSpinner", () => {
  it("is decorative: hidden from assistive tech", () => {
    const wrapper = mount(UiSpinner);
    expect(wrapper.attributes("aria-hidden")).toBe("true");
  });

  it("sizes itself from the size prop", () => {
    const wrapper = mount(UiSpinner, { props: { size: 32 } });
    expect(wrapper.attributes("style")).toContain("32px");
  });
});

describe("UiSheetMessage loading tone", () => {
  it("shows a spinner next to the text and announces it as status", () => {
    const wrapper = mount(UiSheetMessage, { slots: { default: "Cargando…" } });
    expect(wrapper.find("[role=status]").exists()).toBe(true);
    expect(wrapper.findComponent(UiSpinner).exists()).toBe(true);
    expect(wrapper.text()).toContain("Cargando…");
  });

  it("shows no spinner for the empty tone", () => {
    const wrapper = mount(UiSheetMessage, {
      props: { tone: "empty" },
      slots: { default: "Sin datos" },
    });
    expect(wrapper.findComponent(UiSpinner).exists()).toBe(false);
    expect(wrapper.find("[role=status]").exists()).toBe(false);
  });
});
