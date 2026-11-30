import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import PlayerGoalkeeperStats from "../PlayerGoalkeeperStats.vue";

describe("PlayerGoalkeeperStats", () => {
  it("shows games, goals conceded and clean sheets with Spanish labels", () => {
    const wrapper = mount(PlayerGoalkeeperStats, {
      props: { goalkeeper: { games: 12, goalsConceded: 17, cleanSheets: 3 } },
    });
    const text = wrapper.text();
    expect(text).toContain("Como arquero");
    expect(text).toContain("Partidos");
    expect(text).toContain("12");
    expect(text).toContain("Goles recibidos");
    expect(text).toContain("17");
    expect(text).toContain("Vallas invictas");
    expect(text).toContain("3");
  });

  it("renders nothing without a goalkeeper record", () => {
    const wrapper = mount(PlayerGoalkeeperStats, { props: { goalkeeper: null } });
    expect(wrapper.find("section").exists()).toBe(false);
    expect(wrapper.text()).toBe("");
  });
});
