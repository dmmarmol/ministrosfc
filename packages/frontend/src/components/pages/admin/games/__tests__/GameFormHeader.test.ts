import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import GameFormHeader from "../GameFormHeader.vue";

function mountHeader(props: Record<string, unknown> = {}) {
  return mount(GameFormHeader, {
    props: { title: "Programar Partido", submitLabel: "Guardá el partido", ...props },
  });
}

describe("GameFormHeader", () => {
  it("puts the title on the left and Cancelar then the save button at the far right of the same row", () => {
    const wrapper = mountHeader();
    const row = wrapper.get("[data-testid='game-form-header']");
    expect(row.classes()).toEqual(expect.arrayContaining(["flex", "items-center", "justify-between"]));
    expect(row.element.firstElementChild?.tagName).toBe("H2");
    expect(row.element.firstElementChild?.textContent).toContain("Programar Partido");

    const buttons = row.element.querySelectorAll("button, a");
    expect(buttons).toHaveLength(2);
    expect(buttons[0]!.textContent).toContain("Cancelar");
    expect(buttons[1]!.textContent).toContain("Guardá el partido");
    expect(row.element.lastElementChild?.lastElementChild).toBe(buttons[1]);
  });

  it("submits the game form through the form attribute", () => {
    const button = mountHeader({ formId: "game-form" }).get("button[type=submit]");
    expect(button.attributes("type")).toBe("submit");
    expect(button.attributes("form")).toBe("game-form");
  });

  it("shows a saving label and is disabled while loading", () => {
    const button = mountHeader({ loading: true }).get("button[type=submit]");
    expect(button.text()).toContain("Guardando");
    expect(button.attributes("disabled")).toBeDefined();
  });

  it("can be disabled without saying it is saving (the game is still loading)", () => {
    const button = mountHeader({ disabled: true }).get("button[type=submit]");
    expect(button.attributes("disabled")).toBeDefined();
    expect(button.text()).toContain("Guardá el partido");
    expect(button.text()).not.toContain("Guardando");
  });
});
