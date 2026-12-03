import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { useGameLineup } from "~/composables/useGameLineup";
import { snapshot, withLineup } from "./lineupTestHelpers";

const { gameApi } = vi.hoisted(() => ({
  gameApi: {
    updateGameParticipantStats: vi.fn(),
    updateGameParticipantPosition: vi.fn(),
    removeGameParticipant: vi.fn(),
  },
}));
vi.mock("@nuxt/ui/composables", () => ({ useToast: () => ({ add: vi.fn() }) }));
vi.mock("~/composables/useGames", () => ({ useGames: () => gameApi }));

import GameParticipantsFields from "../GameParticipantsFields.vue";

function mountTable() {
  const lineup = useGameLineup();
  lineup.add(snapshot("a", { firstName: "Ana", lastName: "Gómez", jerseyNumber: 9 }));
  lineup.add(snapshot("b", { firstName: "Beto", lastName: "Paz" }));
  const wrapper = mount(withLineup(GameParticipantsFields, {}, lineup));
  return { wrapper, lineup };
}

describe("GameParticipantsFields", () => {
  it("renders one row per lineup row", () => {
    const { wrapper } = mountTable();
    expect(wrapper.findAll("tbody tr")).toHaveLength(2);
    expect(wrapper.text()).toContain("Ana Gómez");
    expect(wrapper.text()).toContain("Beto Paz");
  });

  it("shows each player's default position in the position cell placeholder", () => {
    const { wrapper } = mountTable();
    expect(wrapper.get('td[data-key="position"]').text()).toContain("CB Posición habitual");
  });

  it("removes a row locally from the trash button, with no modal and no API call", async () => {
    const { wrapper, lineup } = mountTable();
    await wrapper.get('[title="Eliminar jugador"]').trigger("click");
    expect(lineup.rows.value).toHaveLength(1);
    expect(wrapper.findAll("tbody tr")).toHaveLength(1);
    expect(gameApi.removeGameParticipant).not.toHaveBeenCalled();
  });

  it("edits goals in the lineup row only, with no API call", async () => {
    const { wrapper, lineup } = mountTable();
    const cell = wrapper.findAll('td[data-key="goalsScored"] .editable-cell')[0]!;
    await cell.trigger("click");
    const input = wrapper.get('td[data-key="goalsScored"] input');
    await input.setValue("3");
    await input.trigger("keydown", { key: "Enter" });
    expect(lineup.rows.value[0]!.goalsScored).toBe(3);
    expect(lineup.rows.value[1]!.goalsScored).toBe(0);
    expect(gameApi.updateGameParticipantStats).not.toHaveBeenCalled();
  });
});
