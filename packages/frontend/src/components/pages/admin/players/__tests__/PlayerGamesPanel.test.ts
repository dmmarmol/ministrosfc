import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { GameStatus, Position } from "@ministrosfc/shared";

vi.mock("~/components/ui/Position/Select.vue", async () => {
  const { defineComponent, h } = await import("vue");
  return { default: defineComponent({ name: "UiPositionSelect", setup: () => () => h("select") }) };
});

import PlayerGamesPanel from "../PlayerGamesPanel.vue";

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
const UAlert = defineComponent({
  props: { title: { type: String, default: "" } },
  setup(props) {
    return () => h("div", { role: "alert" }, props.title);
  },
});

const row = (gameId: string, opponentName: string) => ({
  gameId,
  gameSlug: gameId,
  date: "2026-11-20T21:00:00.000Z",
  status: GameStatus.COMPLETED,
  opponentName,
  homeTeamScore: 3,
  awayTeamScore: 1,
  position: Position.CF,
  goalsScored: 1,
  assists: 0,
  yellowCards: 0,
  redCards: 0,
});

const mountPanel = (props: Record<string, unknown> = {}) =>
  mount(PlayerGamesPanel, {
    props: { rows: [], ...props },
    global: { stubs: { UInput, NuxtLink, UAlert, UBadge: true } },
  });

describe("PlayerGamesPanel", () => {
  it("is a surface box with the filters heading above the rows", () => {
    const w = mountPanel({ rows: [row("g1", "Uno")] });
    const box = w.get("[data-testid=player-games-panel]");
    expect(box.classes()).toContain("bg-surface");
    const html = box.html();
    expect(html.indexOf("gamesLimit")).toBeLessThan(html.indexOf("player-game-g1"));
  });

  it("renders one row per game in the given order", () => {
    const w = mountPanel({ rows: [row("g2", "Dos"), row("g1", "Uno")] });
    const links = w.findAll("tbody a").map((a) => a.text());
    expect(links).toEqual(["vs Dos", "vs Uno"]);
  });

  it("shows the empty message when there are no games", () => {
    expect(mountPanel().text()).toContain("todavía no confirmó ningún partido");
  });

  it("shows a loading state while pending with no rows", () => {
    expect(mountPanel({ pending: true }).text()).toContain("Cargando partidos");
  });

  it("shows an error alert when the list failed", () => {
    const w = mountPanel({ error: new Error("x") });
    expect(w.get("[role=alert]").text()).toContain("No se pudieron cargar");
  });

  it("forwards a row draft with its game id", async () => {
    const w = mountPanel({ rows: [row("g1", "Uno")] });
    await w.get("[data-testid=stat-g1-assists]").trigger("click");
    const input = w.get("[data-testid=stat-g1-assists]");
    await input.setValue("4");
    await input.trigger("keydown", { key: "Enter" });
    expect(w.emitted("update:draft")).toEqual([["g1", { assists: 4 }]]);
  });

  it("changing Cantidad emits the limit and nothing about drafts", async () => {
    const w = mountPanel({ rows: [row("g1", "Uno")] });
    await w.get("select#gamesLimit").setValue("100");
    expect(w.emitted("update:limit")).toEqual([["100"]]);
    expect(w.emitted("update:draft")).toBeUndefined();
  });
});
