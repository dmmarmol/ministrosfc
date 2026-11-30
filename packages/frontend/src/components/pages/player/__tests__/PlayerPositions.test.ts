import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import type { PositionGroupCount } from "@ministrosfc/shared";
import PlayerPositions from "../PlayerPositions.vue";

const GROUPS: PositionGroupCount[] = [
  {
    group: "GOALKEEPER",
    appearances: 12,
    positions: [{ position: "GK", appearances: 12 }],
  },
  {
    group: "DEFENDER",
    appearances: 3,
    positions: [
      { position: "CB", appearances: 2 },
      { position: "RB", appearances: 1 },
    ],
  },
] as PositionGroupCount[];

const mountIt = (groups = GROUPS) => mount(PlayerPositions, { props: { groups } });

describe("PlayerPositions", () => {
  it("lists the groups played with their counts, in the order received", () => {
    const buttons = mountIt().findAll("button");
    expect(buttons).toHaveLength(2);
    expect(buttons[0]!.text()).toContain("Arquero");
    expect(buttons[0]!.text()).toContain("12");
    expect(buttons[1]!.text()).toContain("Defensor");
    expect(buttons[1]!.text()).toContain("3");
  });

  it("starts collapsed and announces it", () => {
    const wrapper = mountIt();
    for (const button of wrapper.findAll("button")) {
      expect(button.attributes("aria-expanded")).toBe("false");
      const panel = wrapper.get(`#${button.attributes("aria-controls")}`);
      expect(panel.attributes("hidden")).toBeDefined();
    }
  });

  it("opens a group on click and shows each specific position with its count", async () => {
    const wrapper = mountIt();
    const defender = wrapper.findAll("button")[1]!;
    await defender.trigger("click");

    expect(defender.attributes("aria-expanded")).toBe("true");
    const panel = wrapper.get(`#${defender.attributes("aria-controls")}`);
    expect(panel.attributes("hidden")).toBeUndefined();
    const rows = panel.findAll("li");
    expect(rows).toHaveLength(2);
    expect(rows[0]!.text()).toContain("CB");
    expect(rows[0]!.text()).toContain("2");
    expect(rows[1]!.text()).toContain("RB");
    expect(rows[1]!.text()).toContain("1");
  });

  it("shows the readable position name next to each label", async () => {
    const wrapper = mountIt();
    await wrapper.findAll("button")[1]!.trigger("click");
    const rows = wrapper.get("[role=region]:not([hidden])").findAll("li");
    expect(rows[0]!.text()).toContain("Defensa Central");
    expect(rows[1]!.text()).toContain("Lateral Derecho");
    expect(rows[0]!.find("[data-testid=position-name]").text()).toBe("Defensa Central");
  });

  it("the specific counts add up to the group count", async () => {
    const wrapper = mountIt();
    await wrapper.findAll("button")[1]!.trigger("click");
    const panel = wrapper.get("[role=region]:not([hidden])");
    const counts = panel
      .findAll("[data-testid=position-count]")
      .map((el) => Number(el.text()));
    expect(counts.reduce((a, b) => a + b, 0)).toBe(3);
  });

  it("closes the group when selected again and keeps the others independent", async () => {
    const wrapper = mountIt();
    const [first, second] = wrapper.findAll("button");
    await first!.trigger("click");
    await second!.trigger("click");
    await first!.trigger("click");
    expect(first!.attributes("aria-expanded")).toBe("false");
    expect(second!.attributes("aria-expanded")).toBe("true");
  });

  it("uses real buttons so keyboard and touch work without extra handlers", () => {
    for (const button of mountIt().findAll("button")) {
      expect(button.attributes("type")).toBe("button");
    }
  });

  it("renders nothing when the player has no position history", () => {
    const wrapper = mountIt([]);
    expect(wrapper.find("section").exists()).toBe(false);
    expect(wrapper.findAll("button")).toHaveLength(0);
  });
});
