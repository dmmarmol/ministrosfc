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
vi.mock("~/composables/useStatisticsAvailablePlayers", () => ({
  useStatisticsAvailablePlayers: () => ({
    availablePlayers: ref([{ value: "p1", label: "Carlos Gómez" }]),
  }),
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

// Picking a player triggers the add; the menu is replaced by a button.
const USelectMenuStub = defineComponent({
  name: "USelectMenu",
  props: ["modelValue", "items"],
  emits: ["update:modelValue"],
  setup(_p, { emit }) {
    return () =>
      h("button", { "data-testid": "pick-player", onClick: () => emit("update:modelValue", "p1") }, "pick");
  },
});

import GameAddParticipant from "../GameAddParticipant.vue";

function mountIt() {
  setActivePinia(createPinia());
  return mount(GameAddParticipant, {
    props: { game: { id: "g1", participants: [], maxPlayers: null } as never },
    global: { stubs: { USelectMenu: USelectMenuStub, UIcon: true } },
  });
}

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
