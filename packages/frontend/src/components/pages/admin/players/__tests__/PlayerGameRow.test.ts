import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { GameStatus, Position } from "@ministrosfc/shared";

vi.mock("~/components/ui/Position/Select.vue", async () => {
  const { defineComponent, h } = await import("vue");
  return {
    default: defineComponent({
      name: "UiPositionSelect",
      props: { modelValue: { type: String, default: undefined } },
      emits: ["update:modelValue"],
      setup(props, { emit }) {
        return () =>
          h("select", {
            "data-testid": "position",
            value: props.modelValue ?? "",
            onChange: (e: Event) =>
              emit("update:modelValue", (e.target as HTMLSelectElement).value || undefined),
          }, [h("option", { value: "" }, "-"), h("option", { value: "GK" }, "GK"), h("option", { value: "CF" }, "CF")]);
      },
    }),
  };
});

import PlayerGameRow from "../PlayerGameRow.vue";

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

const UBadge = defineComponent({
  setup: (_p, { slots }) => () => h("span", { "data-testid": "badge" }, slots.default?.()),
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

const mountRow = (over: Record<string, unknown> = {}) =>
  mount(PlayerGameRow, {
    props: { row: row(over) as never },
    global: { stubs: { UInput, NuxtLink, UBadge } },
  });

describe("PlayerGameRow", () => {
  it("links to the game and shows the opponent", () => {
    const w = mountRow();
    const link = w.get("a");
    expect(link.attributes("href")).toBe("/admin/games/g1");
    expect(link.text()).toBe("vs Rival FC");
  });

  it("binds the position select to the row position", () => {
    const w = mountRow();
    expect((w.get("[data-testid=position]").element as HTMLSelectElement).value).toBe("CF");
  });

  it("emits the new position, and null when it is cleared", async () => {
    const w = mountRow();
    await w.get("[data-testid=position]").setValue("GK");
    await w.get("[data-testid=position]").setValue("");
    expect(w.emitted("update:draft")).toEqual([[{ position: "GK" }], [{ position: null }]]);
  });

  const statInput = async (w: ReturnType<typeof mountRow>, field: string) => {
    await w.get(`[data-testid=stat-${field}]`).trigger("click");
    return w.get(`[data-testid=stat-${field}]`);
  };

  it("shows the four stats as plain text, with no input until one is clicked", () => {
    const w = mountRow();
    expect(w.find("input").exists()).toBe(false);
    expect(w.get("[data-testid=stat-goalsScored]").text()).toBe("2");
    expect(w.get("[data-testid=stat-yellowCards]").text()).toBe("1");
  });

  it("opens a whole-number input from 0 when a stat is clicked", async () => {
    const w = mountRow();
    const input = await statInput(w, "goalsScored");
    expect(input.attributes("min")).toBe("0");
    expect(input.attributes("step")).toBe("1");
    expect((input.element as HTMLInputElement).value).toBe("2");
  });

  it("emits an integer when Enter stores the change", async () => {
    const w = mountRow();
    const input = await statInput(w, "assists");
    await input.setValue("3");
    await input.trigger("keydown", { key: "Enter" });
    expect(w.emitted("update:draft")).toEqual([[{ assists: 3 }]]);
  });

  it("keeps the change when the input loses focus", async () => {
    const w = mountRow();
    const input = await statInput(w, "redCards");
    await input.setValue("1");
    await input.trigger("blur");
    expect(w.emitted("update:draft")).toEqual([[{ redCards: 1 }]]);
  });

  it("emits null for an empty input", async () => {
    const w = mountRow();
    const input = await statInput(w, "goalsScored");
    await input.setValue("");
    await input.trigger("blur");
    expect(w.emitted("update:draft")).toEqual([[{ goalsScored: null }]]);
  });

  it("puts the position and the four stats in one line below the title line", () => {
    const w = mountRow();
    const fields = w.get("[data-testid=position]").element.closest("div")!;
    expect(fields.classList.contains("items-baseline")).toBe(true);
    for (const field of ["goalsScored", "assists", "yellowCards", "redCards"]) {
      expect(fields.contains(w.get(`[data-testid=stat-${field}]`).element)).toBe(true);
    }
    const title = w.get("a").element.parentElement!;
    expect(title.contains(fields)).toBe(false);
    expect(
      title.compareDocumentPosition(fields) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("marks an invalid stat with an error border", () => {
    const w = mountRow({ goalsScored: -1 });
    expect(w.get("[data-testid=stat-goalsScored]").classes()).toContain("ring-error");
    expect(w.get("[data-testid=stat-assists]").classes()).not.toContain("ring-error");
  });

  it.each([{ goalsScored: -1 }, { goalsScored: 1.5 }, { assists: null }])(
    "shows the row message for an invalid stat %j",
    (over) => {
      const w = mountRow(over);
      expect(w.get("[role=alert]").text()).toContain("número entero");
    },
  );

  it("shows no message when every stat is valid", () => {
    expect(mountRow().find("[role=alert]").exists()).toBe(false);
  });

  it("shows the status of a game that was not played, not of a completed one", () => {
    expect(mountRow({ status: GameStatus.SCHEDULED }).find("[data-testid=badge]").exists()).toBe(true);
    expect(mountRow().find("[data-testid=badge]").exists()).toBe(false);
  });
});
