import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { defineComponent, h, ref, watch } from "vue";
import { createPinia, setActivePinia } from "pinia";

// The component uses Nuxt auto-imports that the Vitest setup does not provide.
vi.stubGlobal("watch", watch);

const addGameParticipant = vi.fn();
vi.mock("~/composables/useGames", () => ({
  useGames: () => ({ addGameParticipant }),
}));
const useAvailablePlayers = vi.fn();
vi.mock("~/composables/useStatisticsAvailablePlayers", () => ({
  useStatisticsAvailablePlayers: (...args: unknown[]) => useAvailablePlayers(...args),
}));
const allPlayers = [
  { value: "p1", label: "Carlos Gómez", status: "ACTIVE" },
  { value: "p2", label: "Inés Inactiva", status: "INACTIVE" },
  { value: "p3", label: "Pablo Presente", status: "ACTIVE" },
];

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
    props: ["modelValue", "items", "disabled", "loading", "error"],
    emits: ["update:modelValue"],
    setup(p, { emit }) {
      return () =>
        h("div", { "data-testid": "player-menu", "data-disabled": String(!!p.disabled), "data-loading": String(!!p.loading), "data-error": String(!!p.error) }, [
          h("button", { "data-testid": "pick-player", onClick: () => emit("update:modelValue", "p1") }, "pick"),
          h("ul", (p.items as { value: string; label: string }[]).map((i) => h("li", { "data-value": i.value }, i.label))),
        ]);
    },
  }),
}));

import { OPTION_FILTER_ALL } from "@ministrosfc/shared";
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
    useAvailablePlayers.mockReturnValue({
      availablePlayers: ref(allPlayers),
      pending: ref(false),
      error: ref(null),
    });
    addGameParticipant.mockResolvedValue({ id: "g1", participants: [] });
  });

  it("asks for players of every status", () => {
    mountIt();
    expect(useAvailablePlayers).toHaveBeenCalledWith(OPTION_FILTER_ALL);
  });

  it("lists every player that is not already in the game", () => {
    const wrapper = mountIt({
      id: "g1",
      maxPlayers: null,
      participants: [{ playerId: "p3" }],
    });
    const values = wrapper.findAll("li").map((li) => li.attributes("data-value"));
    expect(values).toEqual(["p1", "p2"]);
  });

  it("passes loading and error state to the dropdown", () => {
    useAvailablePlayers.mockReturnValue({
      availablePlayers: ref([]),
      pending: ref(true),
      error: ref(new Error("x")),
    });
    const menu = mountIt().get('[data-testid="player-menu"]');
    expect(menu.attributes("data-loading")).toBe("true");
    expect(menu.attributes("data-error")).toBe("true");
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
    useAvailablePlayers.mockReturnValue({
      availablePlayers: ref(allPlayers),
      pending: ref(false),
      error: ref(null),
    });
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
