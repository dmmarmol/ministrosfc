import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { useGameLineup } from "~/composables/useGameLineup";
import { snapshot, withLineup } from "./lineupTestHelpers";

const { fetchPlayerById, gameApi } = vi.hoisted(() => ({
  fetchPlayerById: vi.fn(),
  gameApi: {
    addGameParticipant: vi.fn(),
    updateGameParticipantPosition: vi.fn(),
    updateGameParticipantStats: vi.fn(),
    removeGameParticipant: vi.fn(),
  },
}));

vi.mock("~/composables/usePlayers", () => ({
  usePlayers: () => ({ fetchPlayerById }),
}));
vi.mock("@nuxt/ui/composables", () => ({ useToast: () => ({ add: vi.fn() }) }));
vi.mock("~/composables/useGames", () => ({ useGames: () => gameApi }));
vi.mock("~/components/ui/Player/Select.vue", () => ({
  default: defineComponent({
    name: "UiPlayerSelect",
    props: {
      modelValue: { type: String, default: null },
      excludeIds: { type: Array, default: () => [] },
      disabled: { type: Boolean, default: false },
    },
    emits: ["update:modelValue"],
    setup(props) {
      return () =>
        h("div", {
          "data-testid": "player-select",
          "data-exclude": JSON.stringify(props.excludeIds),
          "data-disabled": String(props.disabled),
        });
    },
  }),
}));

import GameAddParticipant from "../GameAddParticipant.vue";

function mountControl(maxPlayers: number | null, lineup = useGameLineup()) {
  const wrapper = mount(
    withLineup(GameAddParticipant, { maxPlayers }, lineup),
  );
  const select = () => wrapper.findComponent({ name: "UiPlayerSelect" });
  return { wrapper, lineup, select };
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchPlayerById.mockImplementation(async (id: string) => ({
    ...snapshot(id),
    status: "ACTIVE",
    invitedById: null,
  }));
});

describe("GameAddParticipant", () => {
  it("adds the picked player to the lineup with one player read and no game request", async () => {
    const { select, lineup } = mountControl(null);
    select().vm.$emit("update:modelValue", "a");
    await flushPromises();

    expect(fetchPlayerById).toHaveBeenCalledTimes(1);
    expect(fetchPlayerById).toHaveBeenCalledWith("a");
    expect(lineup.rows.value.map((r) => r.playerId)).toEqual(["a"]);
    for (const call of Object.values(gameApi)) expect(call).not.toHaveBeenCalled();
  });

  it("hides players already in the lineup from the dropdown", () => {
    const lineup = useGameLineup();
    lineup.add(snapshot("a"));
    const { select } = mountControl(null, lineup);
    expect(select().props("excludeIds")).toEqual(["a"]);
  });

  it("is disabled with the cap message when the lineup is full", () => {
    const lineup = useGameLineup();
    lineup.add(snapshot("a"));
    const { wrapper, select } = mountControl(1, lineup);
    expect(select().props("disabled")).toBe(true);
    expect(wrapper.text()).toContain("número máximo de participantes");
  });

  it("ignores a pick when the lineup is already full", async () => {
    const lineup = useGameLineup();
    lineup.add(snapshot("a"));
    const { select } = mountControl(1, lineup);
    select().vm.$emit("update:modelValue", "b");
    await flushPromises();
    expect(fetchPlayerById).not.toHaveBeenCalled();
    expect(lineup.count.value).toBe(1);
  });

  it("has only the player dropdown: no position selector above it", () => {
    const { wrapper } = mountControl(null);
    expect(wrapper.findComponent({ name: "UiPositionSelect" }).exists()).toBe(false);
    expect(wrapper.findAllComponents({ name: "UiPlayerSelect" })).toHaveLength(1);
    expect(wrapper.text()).not.toContain("Posición");
  });

  it("adds the player with no position of their own; it is chosen in the table later", async () => {
    const { select, lineup } = mountControl(null);
    select().vm.$emit("update:modelValue", "a");
    await flushPromises();
    expect(lineup.rows.value[0]!.position).toBeNull();
    expect(lineup.toPayload()[0]!.position).toBeNull();
  });
});
