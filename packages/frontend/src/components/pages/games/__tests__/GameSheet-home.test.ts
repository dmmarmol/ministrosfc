import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import GameSheet from "../GameSheet.vue";

const NuxtLinkStub = defineComponent({
  props: { to: { type: String, default: "" } },
  setup(props, { slots }) {
    return () => h("a", { href: props.to }, slots.default?.());
  },
});

const game = {
  id: "g1",
  slug: "g1",
  date: "2026-12-10T21:00:00.000Z",
  time: "21:00",
  status: "SCHEDULED",
  opponentTeam: { name: "Atlas" },
} as never;

function mountSheet(detail: boolean) {
  return mount(GameSheet, {
    props: { game, participants: [], detail },
    global: {
      stubs: {
        NuxtLink: NuxtLinkStub,
        UiBackButton: true,
        UiSheetHeading: { template: "<h2><slot /></h2>" },
        HomeArrow: true,
        HomeCtaSlot: true,
        PositionLabel: true,
      },
    },
  });
}

describe("GameSheet on the home photo backdrop", () => {
  it("keeps everything below the ticket in its own wrapper, outside the ticket stack", () => {
    const w = mountSheet(false);
    const lines = w.get(".game-sheet-lines");
    expect(lines.element.closest(".sheet-stack")).toBeNull();
    expect(lines.find("h2").exists()).toBe(true);
    expect(lines.find('a[href="/games/g1"]').exists()).toBe(true);
    expect(w.get(".sheet-stack").find(".game-sheet-lines").exists()).toBe(false);
  });

  it("renders the same wrapper on the detail page, which has no photo", () => {
    const w = mountSheet(true);
    expect(w.find(".game-sheet-lines").exists()).toBe(true);
    expect(w.find(".sheet-stack").exists()).toBe(false);
  });
});
