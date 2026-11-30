import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import PlayerFicha from "~/components/player/PlayerFicha.vue";

function mountFicha(player: Record<string, unknown>) {
  return mount(PlayerFicha, {
    props: {
      player: { id: "p1", firstName: "Ana", lastName: "Gómez", ...player } as never,
      asLink: false,
      showStats: false,
    },
  });
}

describe("PlayerFicha position", () => {
  it("shows the current position when there is one", () => {
    const w = mountFicha({ position: "GK", currentPosition: "CF" });
    expect(w.text()).toContain("CF");
    expect(w.text()).not.toContain("GK");
    expect(w.attributes("aria-label") ?? w.html()).toContain("Delantero Centro");
  });

  it("falls back to the default position", () => {
    const w = mountFicha({ position: "CB", currentPosition: null });
    expect(w.text()).toContain("CB");
  });
});
