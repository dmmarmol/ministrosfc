import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { GameStatus, Position } from "@ministrosfc/shared";

vi.mock("~/components/ui/Position/Select.vue", async () => {
  const { defineComponent, h } = await import("vue");
  return {
    default: defineComponent({
      name: "UiPositionSelect",
      inheritAttrs: false,
      props: {
        modelValue: { type: String, default: undefined },
        borderless: { type: Boolean, default: false },
      },
      emits: ["update:modelValue"],
      setup(props, { emit, attrs }) {
        return () =>
          h(
            "select",
            {
              "data-testid": attrs["data-testid"],
              "data-borderless": String(props.borderless),
              value: props.modelValue ?? "",
              onChange: (e: Event) =>
                emit("update:modelValue", (e.target as HTMLSelectElement).value || undefined),
            },
            [h("option", { value: "" }, "-"), h("option", { value: "GK" }, "GK"), h("option", { value: "CF" }, "CF")],
          );
      },
    }),
  };
});

import PlayerGamesTable from "../PlayerGamesTable.vue";

const UInput = defineComponent({
  inheritAttrs: false,
  props: { modelValue: { type: [String, Number], default: "" } },
  emits: ["update:modelValue"],
  setup(props, { emit, attrs }) {
    return () =>
      h("input", {
        ...attrs,
        value: props.modelValue,
        onInput: (e: Event) => emit("update:modelValue", (e.target as HTMLInputElement).value),
      });
  },
});
const NuxtLink = defineComponent({
  props: { to: { type: String, default: "" } },
  setup(props, { slots }) {
    return () => h("a", { href: props.to }, slots.default?.());
  },
});

const row = (over: Record<string, unknown> = {}) => ({
  gameId: "g1",
  gameSlug: "g1",
  date: "2026-11-20T21:00:00.000Z",
  status: GameStatus.COMPLETED,
  opponentName: "Rival FC",
  homeTeamScore: 3,
  awayTeamScore: 1,
  position: Position.CF,
  goalsScored: 2,
  assists: 0,
  yellowCards: 1,
  redCards: 0,
  ...over,
});

const mountTable = (rows = [row()]) =>
  mount(PlayerGamesTable, {
    props: { rows },
    global: { stubs: { UInput, NuxtLink, UBadge: true } },
  });

const stat = (w: ReturnType<typeof mountTable>, field: string, game = "g1") =>
  w.get(`[data-testid=stat-${game}-${field}]`);

describe("PlayerGamesTable", () => {
  it("has the icon headers of the game form participants table", () => {
    const heads = mountTable().findAll("thead th").map((th) => th.text());
    expect(heads).toEqual(expect.arrayContaining(["⚽ Gol", "🎯 Asist.", "🟨", "🟥"]));
  });

  it("links each game and shows its date", () => {
    const w = mountTable();
    expect(w.get("tbody a").attributes("href")).toBe("/admin/games/g1");
    expect(w.get("tbody a").text()).toBe("vs Rival FC");
    expect(w.get("[data-testid=player-game-g1]").text()).toContain("20/11/2026");
  });

  it("shows the stats as plain text until one is clicked", async () => {
    const w = mountTable();
    expect(w.find("tbody input").exists()).toBe(false);
    expect(stat(w, "goalsScored").text()).toBe("2");
    await stat(w, "goalsScored").trigger("click");
    const input = stat(w, "goalsScored");
    expect(input.attributes("type")).toBe("number");
    expect(input.attributes("min")).toBe("0");
  });

  it("emits the draft with the game id when Enter stores a stat", async () => {
    const w = mountTable();
    await stat(w, "assists").trigger("click");
    await stat(w, "assists").setValue("3");
    await stat(w, "assists").trigger("keydown", { key: "Enter" });
    expect(w.emitted("update:draft")).toEqual([["g1", { assists: 3 }]]);
  });

  it("drops what was typed when the input loses focus, like the game form", async () => {
    const w = mountTable();
    await stat(w, "redCards").trigger("click");
    await stat(w, "redCards").setValue("1");
    await stat(w, "redCards").trigger("blur");
    expect(w.emitted("update:draft")).toBeUndefined();
  });

  it("emits null for an empty stat", async () => {
    const w = mountTable();
    await stat(w, "goalsScored").trigger("click");
    await stat(w, "goalsScored").setValue("");
    await stat(w, "goalsScored").trigger("keydown", { key: "Enter" });
    expect(w.emitted("update:draft")).toEqual([["g1", { goalsScored: null }]]);
  });

  it("uses a borderless position select and emits null when cleared", async () => {
    const w = mountTable();
    const select = w.get("[data-testid=position-g1]");
    expect(select.attributes("data-borderless")).toBe("true");
    await select.setValue("GK");
    await select.setValue("");
    expect(w.emitted("update:draft")).toEqual([
      ["g1", { position: "GK" }],
      ["g1", { position: null }],
    ]);
  });

  it("flags an invalid stat and explains it", () => {
    const w = mountTable([row({ goalsScored: -1 })]);
    expect(stat(w, "goalsScored").classes()).toContain("ring-error");
    expect(w.get("[role=alert]").text()).toContain("99");
  });
});
