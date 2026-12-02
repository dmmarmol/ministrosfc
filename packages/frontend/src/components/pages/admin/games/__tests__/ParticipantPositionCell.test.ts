import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { Position } from "@ministrosfc/shared";
import { useGameLineup } from "~/composables/useGameLineup";
import { snapshot, withLineup } from "./lineupTestHelpers";

const { gameApi } = vi.hoisted(() => ({
  gameApi: { updateGameParticipantPosition: vi.fn() },
}));
vi.mock("@nuxt/ui/composables", () => ({ useToast: () => ({ add: vi.fn() }) }));
vi.mock("~/composables/useGames", () => ({ useGames: () => gameApi }));
vi.mock("~/components/ui/Position/Select.vue", () => ({
  default: defineComponent({
    name: "UiPositionSelect",
    props: {
      modelValue: { type: String, default: undefined },
      placeholder: { type: String, default: "" },
    },
    emits: ["update:modelValue"],
    setup: (props) => () =>
      h("div", { "data-testid": "position-select" }, props.placeholder),
  }),
}));

import ParticipantPositionCell from "../ParticipantPositionCell.vue";

describe("ParticipantPositionCell", () => {
  it("changes the position of the lineup row and makes no API call", async () => {
    const lineup = useGameLineup();
    lineup.add(snapshot("a"));
    const wrapper = mount(
      withLineup(
        ParticipantPositionCell,
        { playerId: "a", position: null },
        lineup,
      ),
    );

    wrapper
      .findComponent({ name: "UiPositionSelect" })
      .vm.$emit("update:modelValue", Position.CF);

    expect(lineup.rows.value[0]!.position).toBe(Position.CF);
    expect(gameApi.updateGameParticipantPosition).not.toHaveBeenCalled();
  });

  it("shows the player's default position before the placeholder text", () => {
    const lineup = useGameLineup();
    lineup.add(snapshot("a"));
    const wrapper = mount(
      withLineup(
        ParticipantPositionCell,
        { playerId: "a", position: null, defaultPosition: Position.CF },
        lineup,
      ),
    );
    expect(wrapper.get("[data-testid='position-select']").text()).toBe(
      "CF Posición habitual",
    );
  });

  it("shows only the placeholder text when the player has no default position", () => {
    const lineup = useGameLineup();
    lineup.add(snapshot("a"));
    const wrapper = mount(
      withLineup(ParticipantPositionCell, { playerId: "a", position: null }, lineup),
    );
    expect(wrapper.get("[data-testid='position-select']").text()).toBe(
      "Posición habitual",
    );
  });
});
