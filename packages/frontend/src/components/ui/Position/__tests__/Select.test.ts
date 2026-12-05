import { describe, it, expect, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { Position, PositionDisplayName } from "@ministrosfc/shared";

vi.mock("../Label.vue", async () => {
  const { defineComponent, h } = await import("vue");
  return {
    default: defineComponent({
      name: "UiPositionLabel",
      props: { position: { type: String, default: null } },
      setup: (p) => () => h("span", { class: "pos-label" }, p.position),
    }),
  };
});

import PositionSelect from "../Select.vue";

// Renders the slots the real USelectMenu renders so option and field markup can be asserted.
const USelectMenuStub = defineComponent({
  name: "USelectMenu",
  inheritAttrs: false,
  props: {
    modelValue: { type: String, default: undefined },
    items: { type: Array, default: () => [] },
    ui: { type: Object, default: () => ({}) },
    label: { type: String, default: undefined },
  },
  emits: ["update:modelValue"],
  setup(props, { slots, emit, attrs }) {
    return () =>
      h("div", { "data-testid": "menu", "data-size": attrs.size as string, "data-content-class": (props.ui as { content?: string }).content, "data-item-class": (props.ui as { item?: string }).item, "data-base-class": (props.ui as { base?: string }).base, "data-trailing-class": (props.ui as { trailingIcon?: string }).trailingIcon }, [
        h("div", { "data-testid": "field" }, slots.default?.({ modelValue: props.modelValue })),
        ...(props.items as { value: string; label: string }[]).map((item) =>
          h("div", { class: "option", onClick: () => emit("update:modelValue", item.value) }, [
            h("span", { class: "lead" }, slots["item-leading"]?.({ item })),
            h("span", { class: "text" }, slots["item-label"]?.({ item })),
          ]),
        ),
      ]);
  },
});

function mountIt(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
  return mount(PositionSelect, {
    props: { includeAll: false, ...props },
    attrs,
    global: { stubs: { USelectMenu: USelectMenuStub } },
  });
}

describe("UiPositionSelect option rendering", () => {
  it("renders the position label and the readable name in every option", () => {
    const options = mountIt().findAll(".option");
    const positions = Object.values(Position);
    expect(options).toHaveLength(positions.length);
    positions.forEach((pos, i) => {
      expect(options[i]!.find(".pos-label").text()).toBe(pos);
      expect(options[i]!.find(".text").text()).toBe(PositionDisplayName[pos]);
    });
  });

  it("shows the label and name of the current position in the closed field", () => {
    const w = mountIt({ modelValue: Position.GK });
    expect(w.get('[data-testid="field"] .pos-label').text()).toBe(Position.GK);
    expect(w.get('[data-testid="field"]').text()).toContain(PositionDisplayName[Position.GK]);
  });

  it("shows no label in the closed field when no position is chosen", () => {
    const w = mountIt({ modelValue: undefined });
    expect(w.find('[data-testid="field"] .pos-label').exists()).toBe(false);
    expect(w.get('[data-testid="field"]').text()).toBe("Todas las posiciones");
  });

  it("keeps rendering labels when used small inside a table row", () => {
    const w = mountIt({ modelValue: Position.CB }, { size: "sm" });
    expect(w.get('[data-testid="menu"]').attributes("data-size")).toBe("sm");
    expect(w.findAll(".option .pos-label").length).toBe(Object.values(Position).length);
    expect(w.get('[data-testid="field"] .pos-label').text()).toBe(Position.CB);
  });

  it("places the menu content in the sheet palette scope, since it renders outside the page", () => {
    const w = mountIt();
    expect(w.get('[data-testid="menu"]').attributes("data-content-class")).toContain("sheet-portal");
  });

  it("centers label and name vertically in options and in the closed field", () => {
    const w = mountIt({ modelValue: Position.GK });
    expect(w.get('[data-testid="menu"]').attributes("data-item-class")).toContain("items-center");
    expect(w.get('[data-testid="field"] > span').classes()).toContain("items-center");
    expect(w.get(".option .text > div").classes()).toContain("items-center");
    expect(w.get(".option .text > div").classes()).not.toContain("py-1");
    expect(w.get(".option .lead > div").classes()).toContain("items-center");
  });

  it("emits the chosen position", async () => {
    const w = mountIt();
    await w.findAll(".option")[1]!.trigger("click");
    expect(w.emitted("update:modelValue")![0]).toEqual([Object.values(Position)[1]]);
  });

  it("keeps its border and chevron by default", () => {
    const menu = mountIt().get("[data-testid=menu]");
    expect(menu.attributes("data-base-class")).not.toContain("ring-transparent");
    expect(menu.attributes("data-trailing-class")).toBeUndefined();
  });

  it("hides the border and the chevron until interacted with when borderless", () => {
    const menu = mountIt({ borderless: true }).get("[data-testid=menu]");
    expect(menu.attributes("data-base-class")).toContain("ring-transparent");
    expect(menu.attributes("data-base-class")).toContain("data-[state=open]:ring-primary");
    expect(menu.attributes("data-trailing-class")).toContain("opacity-0");
    expect(menu.attributes("data-content-class")).toBe("min-w-fit sheet-portal");
  });
});
