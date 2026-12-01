import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { defineComponent, h, watch } from "vue";
import { createPinia, setActivePinia } from "pinia";

// The component uses Nuxt auto-imports that the Vitest setup does not provide.
vi.stubGlobal("watch", watch);

const addGameParticipant = vi.fn();
vi.mock("~/composables/useGames", () => ({
  useGames: () => ({ addGameParticipant }),
}));
vi.mock("~/components/ui/Position/Select.vue", () => ({
  default: defineComponent({
    name: "UiPositionSelect",
    props: ["modelValue", "includeAll", "placeholder"],
    emits: ["update:modelValue"],
    setup(props, { emit }) {
      return () =>
        h(
          "select",
          {
            "data-testid": "position-select",
            value: props.modelValue ?? "",
            onChange: (e: Event) =>
              emit("update:modelValue", (e.target as HTMLSelectElement).value || undefined),
          },
          ["", "GK", "CF"].map((p) => h("option", { value: p }, p)),
        );
    },
  }),
}));

// The shared player dropdown is covered by its own tests; here it is a list plus a pick button.
vi.mock("~/components/ui/Player/Select.vue", () => ({
  default: defineComponent({
    name: "UiPlayerSelect",
    props: ["modelValue", "excludeIds", "disabled"],
    emits: ["update:modelValue"],
    setup(p, { emit }) {
      return () =>
        h("div", { "data-testid": "player-menu", "data-disabled": String(!!p.disabled), "data-excluded": (p.excludeIds as string[]).join(",") }, [
          h("button", { "data-testid": "pick-player", onClick: () => emit("update:modelValue", "p1") }, "pick"),
        ]);
    },
  }),
}));

import GameAddParticipant from "../GameAddParticipant.vue";
import { useAdminGamesStore } from "~/stores/admin-games";

function mountIt(game: Record<string, unknown> = { id: "g1", participants: [], maxPlayers: null }) {
  setActivePinia(createPinia());
  useAdminGamesStore().setSelectedGame(game as never);
  return mount(GameAddParticipant, {
    props: { game: game as never },
    global: { stubs: { UIcon: true } },
  });
}

describe("GameAddParticipant player list", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    addGameParticipant.mockResolvedValue({ id: "g1", participants: [] });
  });

  it("asks the dropdown to hide the players already in the game", () => {
    const wrapper = mountIt({
      id: "g1",
      maxPlayers: null,
      participants: [{ playerId: "p3" }, { playerId: "p9" }],
    });
    expect(wrapper.get('[data-testid="player-menu"]').attributes("data-excluded")).toBe("p3,p9");
  });

  it("hides nobody when the game has no participants", () => {
    expect(mountIt().get('[data-testid="player-menu"]').attributes("data-excluded")).toBe("");
  });

  it("adds a player picked from the list", async () => {
    const wrapper = mountIt();
    await wrapper.get('[data-testid="pick-player"]').trigger("click");
    await flushPromises();
    expect(addGameParticipant).toHaveBeenCalledWith("g1", "p1", null);
  });

  it("disables the control and warns when the game is full", () => {
    const wrapper = mountIt({
      id: "g1",
      maxPlayers: 1,
      participants: [{ playerId: "p3" }],
    });
    expect(wrapper.get('[data-testid="player-menu"]').attributes("data-disabled")).toBe("true");
    expect(wrapper.text()).toContain("Se ha alcanzado el número máximo de participantes.");
  });
});

describe("GameAddParticipant position", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    addGameParticipant.mockResolvedValue({ id: "g1", participants: [] });
  });

  it("sends the chosen position when the player is added", async () => {
    const wrapper = mountIt();
    await wrapper.get('[data-testid="position-select"]').setValue("GK");
    await wrapper.get('[data-testid="pick-player"]').trigger("click");
    await flushPromises();
    expect(addGameParticipant).toHaveBeenCalledWith("g1", "p1", "GK");
  });

  it("sends no position when none is chosen", async () => {
    const wrapper = mountIt();
    await wrapper.get('[data-testid="pick-player"]').trigger("click");
    await flushPromises();
    expect(addGameParticipant).toHaveBeenCalledWith("g1", "p1", null);
  });

  it("resets the chosen position after adding", async () => {
    const wrapper = mountIt();
    await wrapper.get('[data-testid="position-select"]').setValue("CF");
    await wrapper.get('[data-testid="pick-player"]').trigger("click");
    await flushPromises();
    await wrapper.get('[data-testid="pick-player"]').trigger("click");
    await flushPromises();
    expect(addGameParticipant).toHaveBeenLastCalledWith("g1", "p1", null);
  });
});
