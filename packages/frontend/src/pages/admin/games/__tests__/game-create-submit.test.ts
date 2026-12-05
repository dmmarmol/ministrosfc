import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { computed, onMounted, ref } from "vue";
import { Position } from "@ministrosfc/shared";

const { createGame, updateGame, push, queryGet, store, auth } = vi.hoisted(() => ({
  auth: { isAdmin: true },
  createGame: vi.fn(),
  updateGame: vi.fn(),
  push: vi.fn(),
  queryGet: vi.fn(() => ""),
  store: { selectedGame: null as unknown, setSelectedGame: vi.fn() },
}));

vi.mock("nuxt/app", () => ({
  useHead: vi.fn(),
  useRouter: () => ({ push }),
  onBeforeRouteLeave: vi.fn(),
}));
vi.mock("vue-router", () => ({
  useRoute: () => ({ params: { id: "g1" }, query: {} }),
  useRouter: () => ({ push }),
  onBeforeRouteLeave: vi.fn(),
}));
vi.mock("~/composables/useGames", () => ({
  useGames: () => ({
    createGame,
    updateGame,
    fetchGameById: async () => store.selectedGame,
  }),
}));
vi.mock("~/composables/useQueryParams", () => ({
  useQueryParams: () => ({ get: queryGet }),
}));
vi.mock("~/stores/auth", () => ({
  useAuthStore: () => ({
    get isAdmin() {
      return auth.isAdmin;
    },
  }),
}));
vi.mock("~/stores/admin-games", () => ({ useAdminGamesStore: () => store }));
vi.mock("~/utils/gameCreationDraft", () => ({
  consumeGameCreationDraft: () => null,
  saveGameCreationDraft: vi.fn(),
}));

vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useHead", vi.fn());
vi.stubGlobal("computed", computed);
vi.stubGlobal("onMounted", onMounted);
vi.stubGlobal("ref", ref);

// The form validates and builds the payload; here it just emits a ready one.
const payload = {
  opponentTeamId: "team-1",
  date: "2026-12-10",
  time: "21:00",
  competitionType: "FRIENDLY",
  playgroundId: null,
  maxPlayers: 16,
  tournamentId: "",
  expectedUpdatedAt: "",
  homeTeamScore: 3,
  awayTeamScore: 1,
  status: "COMPLETED",
  participants: [
    { playerId: "a", position: Position.CB, goalsScored: 0, assists: 0, yellowCards: 0, redCards: 0 },
    { playerId: "b", position: null, goalsScored: 0, assists: 0, yellowCards: 0, redCards: 0 },
  ],
};

vi.mock("../../../../components/pages/admin/games/GameForm.vue", async () => {
  const { defineComponent, h } = await import("vue");
  return {
    default: defineComponent({
      name: "GameForm",
      props: ["loading", "error", "game", "initialDraft"],
      emits: ["submit", "create-team"],
      setup(props, { emit }) {
        return () =>
          h("div", [
            h("p", { "data-testid": "error" }, props.error),
            h("button", {
              "data-testid": "go",
              onClick: () => emit("submit", mockPayload()),
            }),
            h("span", { "data-testid": "loading" }, String(props.loading)),
          ]);
      },
    }),
  };
});
vi.mock("../../../../components/pages/admin/games/GameFormHeader.vue", async () => {
  const { defineComponent, h } = await import("vue");
  return { default: defineComponent({ name: "GameFormHeader", setup: () => () => h("div") }) };
});
const stubs = { UiBackButton: true, UiUnsavedChangesModal: true };
function mockPayload() {
  return payload;
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.isAdmin = true;
  queryGet.mockReturnValue("");
});

async function mountPage(path: "create" | "edit") {
  const Page =
    path === "create"
      ? (await import("../create.vue")).default
      : (await import("../[id]/index.vue")).default;
  if (path === "edit") {
    store.selectedGame = { id: "g1", participants: [] };
  }
  const wrapper = mount(Page as never, { global: { stubs } });
  await flushPromises();
  return wrapper;
}

describe("create page saves the game and its lineup in one request", () => {
  it("calls createGame exactly once with the participants and the game fields", async () => {
    createGame.mockResolvedValue({ id: "new" });
    const wrapper = await mountPage("create");
    await wrapper.get("[data-testid='go']").trigger("click");
    await flushPromises();

    expect(createGame).toHaveBeenCalledTimes(1);
    expect(createGame.mock.calls[0]![0]).toMatchObject({
      opponentTeamId: "team-1",
      competitionType: "FRIENDLY",
      participants: payload.participants,
      homeTeamScore: 3,
      awayTeamScore: 1,
    });
    expect(push).toHaveBeenCalledWith("/admin/games");
  });

  it("does not fire a second request while saving", async () => {
    let finish!: (v: unknown) => void;
    createGame.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const wrapper = await mountPage("create");
    await wrapper.get("[data-testid='go']").trigger("click");
    await wrapper.get("[data-testid='go']").trigger("click");
    expect(createGame).toHaveBeenCalledTimes(1);
    finish({ id: "new" });
    await flushPromises();
  });

  it("shows the error, keeps the form and does not navigate when saving fails", async () => {
    createGame.mockRejectedValue(new Error("Hay un jugador repetido"));
    const wrapper = await mountPage("create");
    await wrapper.get("[data-testid='go']").trigger("click");
    await flushPromises();

    expect(wrapper.get("[data-testid='error']").text()).toContain("Hay un jugador repetido");
    expect(push).not.toHaveBeenCalled();
    expect(wrapper.get("[data-testid='loading']").text()).toBe("false");
  });

  it("makes no request until the admin saves", async () => {
    await mountPage("create");
    expect(createGame).not.toHaveBeenCalled();
    expect(updateGame).not.toHaveBeenCalled();
  });
});

describe("edit page saves the game and the full lineup in one request", () => {
  it("calls updateGame once with the whole participants list and no read-model spread", async () => {
    updateGame.mockResolvedValue({ id: "g1" });
    const wrapper = await mountPage("edit");
    await wrapper.get("[data-testid='go']").trigger("click");
    await flushPromises();

    expect(updateGame).toHaveBeenCalledTimes(1);
    const [id, body] = updateGame.mock.calls[0]!;
    expect(id).toBe("g1");
    expect(body.participants).toEqual(payload.participants);
    expect(body).not.toHaveProperty("draftParticipantIds");
    expect(push).toHaveBeenCalledWith("/admin/games");
  });

  it("keeps the form and shows the error when updating fails", async () => {
    updateGame.mockRejectedValue(new Error("No se pudo"));
    const wrapper = await mountPage("edit");
    await wrapper.get("[data-testid='go']").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-testid='error']").text()).toContain("No se pudo");
    expect(push).not.toHaveBeenCalled();
  });

  it("sends the scores for an editor too, but the status only for an admin", async () => {
    updateGame.mockResolvedValue({ id: "g1" });
    auth.isAdmin = false;
    const editor = await mountPage("edit");
    await editor.get("[data-testid='go']").trigger("click");
    await flushPromises();
    const editorBody = updateGame.mock.calls[0]![1];
    expect(editorBody).toMatchObject({ homeTeamScore: 3, awayTeamScore: 1 });
    expect(editorBody).not.toHaveProperty("status");

    updateGame.mockClear();
    auth.isAdmin = true;
    const admin = await mountPage("edit");
    await admin.get("[data-testid='go']").trigger("click");
    await flushPromises();
    expect(updateGame.mock.calls[0]![1]).toMatchObject({ status: "COMPLETED", homeTeamScore: 3 });
  });
});
