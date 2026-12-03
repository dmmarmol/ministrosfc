import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, Suspense } from "vue";
import { PlayerType, Position } from "@ministrosfc/shared";

const { gameApi } = vi.hoisted(() => ({
  gameApi: {
    addGameParticipant: vi.fn(),
    removeGameParticipant: vi.fn(),
    updateGameParticipantStats: vi.fn(),
    updateGameParticipantPosition: vi.fn(),
  },
}));
vi.mock("@nuxt/ui/composables", () => ({ useToast: () => ({ add: vi.fn() }) }));
vi.mock("~/composables/useGames", () => ({ useGames: () => gameApi }));
vi.mock("~/composables/useOpponentTeams", () => ({
  useOpponentTeams: () => ({ fetchOpponentTeams: async () => [] }),
}));
vi.mock("~/composables/useTournaments", () => ({
  useTournaments: () => ({ fetchTournaments: async () => [] }),
}));
vi.mock("~/composables/usePlayers", () => ({
  usePlayers: () => ({ fetchPlayerById: vi.fn() }),
}));
vi.mock("../GameFormFields.vue", () => ({
  default: defineComponent({ name: "GameFormFields", setup: () => () => h("div") }),
}));
vi.mock("../GameAddParticipant.vue", () => ({
  default: defineComponent({ name: "GameAddParticipant", props: { maxPlayers: { type: Number, default: null } }, setup: () => () => h("div") }),
}));

import GameForm from "../GameForm.vue";

const participant = (id: string, playerId: string) => ({
  id,
  playerId,
  position: Position.CB,
  goalsScored: 0,
  assists: 0,
  yellowCards: 0,
  redCards: 0,
  player: {
    id: playerId,
    firstName: `N${id}`,
    lastName: `L${id}`,
    nickname: "",
    jerseyNumber: null,
    playerType: PlayerType.REGISTERED,
    position: Position.CB,
    invitedById: "",
  },
});

async function mountForm(props: Record<string, unknown> = {}) {
  const wrapper = mount(
    defineComponent({
      render: () => h(Suspense, null, { default: () => h(GameForm, props) }),
    }),
  );
  await flushPromises();
  return wrapper;
}

beforeEach(() => vi.clearAllMocks());

describe("GameForm lineup", () => {
  it("starts empty on create with a zero count", async () => {
    const wrapper = await mountForm();
    expect(wrapper.text()).toContain("Participantes (0)");
  });

  it("starts from the saved participants on edit and shows their count", async () => {
    const game = {
      id: "g1",
      opponentTeamId: "t",
      date: "2026-12-10T21:00:00.000Z",
      competitionType: "FRIENDLY",
      maxPlayers: 10,
      participants: [participant("p1", "a"), participant("p2", "b")],
    };
    const wrapper = await mountForm({ game });
    expect(wrapper.text()).toContain("Participantes (2)");
    expect(wrapper.findAll("tbody tr")).toHaveLength(2);
    for (const call of Object.values(gameApi)) expect(call).not.toHaveBeenCalled();
  });

  it("blocks submit with the cap message when there are more rows than the cap", async () => {
    const game = {
      id: "g1",
      opponentTeamId: "t",
      date: "2026-12-10T21:00:00.000Z",
      competitionType: "FRIENDLY",
      maxPlayers: 1,
      participants: [participant("p1", "a"), participant("p2", "b")],
    };
    const wrapper = await mountForm({ game });
    await wrapper.get("form").trigger("submit");
    expect(wrapper.emitted("submit")).toBeUndefined();
    expect(wrapper.text()).toContain("cupo máximo es 1");
  });

  it("emits submit once the rows are at or below the cap", async () => {
    const game = {
      id: "g1",
      opponentTeamId: "t",
      date: "2026-12-10T21:00:00.000Z",
      competitionType: "FRIENDLY",
      maxPlayers: 2,
      participants: [participant("p1", "a"), participant("p2", "b")],
    };
    const wrapper = await mountForm({ game });
    await wrapper.get("form").trigger("submit");
    const form = wrapper.findComponent(GameForm);
    expect(form.emitted("submit")).toHaveLength(1);
  });
});

describe("GameForm goals rules (spec 029)", () => {
  const withGoals = (goals: number[], homeTeamScore: number | null, extra: Record<string, unknown> = {}) => ({
    id: "g1",
    opponentTeamId: "t",
    date: "2026-12-10T21:00:00.000Z",
    competitionType: "FRIENDLY",
    maxPlayers: 16,
    homeTeamScore,
    awayTeamScore: null,
    participants: goals.map((g, i) => ({ ...participant(`p${i}`, `pl${i}`), goalsScored: g })),
    ...extra,
  });

  const submit = async (wrapper: Awaited<ReturnType<typeof mountForm>>) => {
    await wrapper.get("form").trigger("submit");
    return wrapper.findComponent(GameForm).emitted("submit");
  };

  it("blocks saving when the player goals exceed the Ministros goals", async () => {
    const wrapper = await mountForm({ game: withGoals([2, 1], 2) });
    expect(await submit(wrapper)).toBeUndefined();
    expect(wrapper.text()).toContain("superan los goles de Ministros");
  });

  it("saves when the player goals are fewer than, or equal to, the Ministros goals", async () => {
    expect(await submit(await mountForm({ game: withGoals([1, 1], 3) }))).toHaveLength(1);
    expect(await submit(await mountForm({ game: withGoals([1, 1], 2) }))).toHaveLength(1);
  });

  it("blocks saving when a player has goals and the Ministros goals are empty", async () => {
    const wrapper = await mountForm({ game: withGoals([1], null) });
    expect(await submit(wrapper)).toBeUndefined();
    expect(wrapper.text()).toContain("indicá también los goles de Ministros");
  });

  it("clears the message as soon as the values are consistent", async () => {
    const wrapper = await mountForm({ game: withGoals([2, 1], 2) });
    await submit(wrapper);
    expect(wrapper.text()).toContain("superan los goles de Ministros");
    await wrapper.get("#homeTeamScore").setValue("3");
    expect(wrapper.text()).not.toContain("superan los goles de Ministros");
  });

  it("includes both scores in the submitted payload", async () => {
    const wrapper = await mountForm({ game: withGoals([], 3, { awayTeamScore: 1 }) });
    const emitted = await submit(wrapper);
    expect(emitted![0]![0]).toMatchObject({ homeTeamScore: 3, awayTeamScore: 1 });
  });

  it("blocks saving while a goals input holds an invalid value", async () => {
    const wrapper = await mountForm({ game: withGoals([], 3) });
    await wrapper.get("#awayTeamScore").setValue("1.5");
    expect(await submit(wrapper)).toBeUndefined();
    expect(wrapper.text()).toContain("Ingresá un número entero de 0 o más.");
  });
});
